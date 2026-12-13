import 'server-only';

export type OpenAiJson = Record<string, unknown>;

export class AiProviderError extends Error {
  readonly code: string;
  readonly status: number | null;
  readonly retryable: boolean;

  constructor(message: string, code: string, options?: { status?: number | null; retryable?: boolean }) {
    super(message);
    this.name = 'AiProviderError';
    this.code = code;
    this.status = options?.status ?? null;
    this.retryable = options?.retryable ?? false;
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseJsonObject(content: unknown): OpenAiJson {
  if (typeof content !== 'string' || !content.trim()) {
    throw new AiProviderError('AI가 빈 응답을 반환했습니다. 잠시 후 다시 시도하세요.', 'AI_EMPTY_RESPONSE', { retryable: true });
  }

  try {
    const parsed: unknown = JSON.parse(content);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not-object');
    }
    return parsed as OpenAiJson;
  } catch {
    throw new AiProviderError('AI 응답 형식이 올바르지 않습니다. 재시도해 주세요.', 'AI_INVALID_JSON', { retryable: true });
  }
}

function classifyProviderError(status: number, payload: unknown): AiProviderError {
  const root = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
  const providerError = root.error && typeof root.error === 'object'
    ? root.error as Record<string, unknown>
    : {};
  const providerCode = String(providerError.code ?? providerError.type ?? root.code ?? '');
  const providerMessage = String(providerError.message ?? root.message ?? '').replace(/[\\r\\n]+/g, ' ').slice(0, 500);
  const detail = [providerCode, providerMessage].filter(Boolean).join(' — ');

  if (status === 401 || status === 403) {
    return new AiProviderError(
      'PleumRouter API 인증에 실패했습니다. Cloudflare의 AI_API_KEY Secret이 올바른지, 해당 프로젝트에서 API 사용 권한이 있는지 확인하세요.',
      'AI_AUTH_FAILED',
      { status },
    );
  }
  if (status === 404 || providerCode.includes('model_not_found')) {
    return new AiProviderError(
      '설정된 AI 모델을 찾을 수 없습니다. AI_STAGE1_MODEL 또는 AI_INTERVIEW_MODEL 값을 gpt-4.1 등 사용 가능한 모델명으로 확인하세요.',
      'AI_MODEL_NOT_FOUND',
      { status },
    );
  }
  if (status === 429) {
    return new AiProviderError(
      'PleumRouter 요청 한도 또는 사용량 한도에 도달했습니다. OpenAI 프로젝트의 결제·사용량 한도와 요청 제한을 확인한 뒤 다시 시도하세요.',
      'AI_RATE_LIMITED',
      { status, retryable: true },
    );
  }
  if (status >= 500 || status === 408 || status === 409) {
    return new AiProviderError(
      'PleumRouter 서비스가 일시적으로 응답하지 않습니다. 잠시 후 다시 시도하세요.',
      'AI_PROVIDER_UNAVAILABLE',
      { status, retryable: true },
    );
  }
  return new AiProviderError(
    `PleumRouter 요청이 거부되었습니다 (HTTP ${status}). ${detail || '응답 본문에 오류 설명이 없습니다.'}`,
    providerCode || 'AI_REQUEST_REJECTED',
    { status },
  );
}

export async function callOpenAiJson(options: {
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  model: string;
  timeoutMs?: number;
}): Promise<OpenAiJson> {
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiProviderError(
      'AI_API_KEY가 Cloudflare Worker Secret에 설정되지 않았습니다.',
      'AI_API_KEY_MISSING',
    );
  }

  const model = options.model.trim();
  if (!model) {
    throw new AiProviderError('AI 모델 이름이 비어 있습니다. AI_STAGE1_MODEL 또는 AI_INTERVIEW_MODEL을 확인하세요.', 'AI_MODEL_NOT_CONFIGURED');
  }

  const timeoutMs = options.timeoutMs ?? 22000;
  let lastError: AiProviderError | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const baseUrl = (process.env.AI_BASE_URL || 'https://apirouter.pleum.ai/v1').replace(/\/+$/, '');
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.15,
          max_tokens: options.maxTokens,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: options.systemPrompt },
            { role: 'user', content: options.userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        const responseText = await response.text().catch(() => '');
        let payload: unknown = null;
        try {
          payload = responseText ? JSON.parse(responseText) : null;
        } catch {
          payload = { message: responseText.slice(0, 500) };
        }
        console.error('[AI] PleumRouter rejected request', {
          model,
          status: response.status,
          providerError: payload && typeof payload === 'object'
            ? (payload as Record<string, unknown>).error ?? (payload as Record<string, unknown>).message ?? 'unknown'
            : 'unknown',
        });
        const error = classifyProviderError(response.status, payload);
        if (error.retryable && attempt === 0) {
          lastError = error;
          console.warn('[AI] transient provider error; retrying', { model, code: error.code, status: error.status });
          await wait(500);
          continue;
        }
        throw error;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!payload || typeof payload !== 'object') {
        throw new AiProviderError('PleumRouter 응답을 읽을 수 없습니다. 잠시 후 다시 시도하세요.', 'AI_INVALID_PROVIDER_RESPONSE', { retryable: true });
      }

      const data = payload as {
        choices?: Array<{
          finish_reason?: string | null;
          message?: { content?: unknown };
        }>;
      };
      const choice = data.choices?.[0];
      if (!choice) {
        throw new AiProviderError('PleumRouter가 평가 결과를 반환하지 않았습니다.', 'AI_MISSING_CHOICE', { retryable: true });
      }
      if (choice.finish_reason === 'length') {
        throw new AiProviderError('AI 응답이 길이 제한으로 중간에 잘렸습니다. 다시 시도하거나 평가 자료를 줄여주세요.', 'AI_OUTPUT_TRUNCATED', { retryable: true });
      }
      if (choice.finish_reason === 'content_filter') {
        throw new AiProviderError('AI 응답이 콘텐츠 안전 필터에 의해 중단되었습니다. 입력 자료를 확인하세요.', 'AI_OUTPUT_FILTERED');
      }

      return parseJsonObject(choice.message?.content);
    } catch (error) {
      const normalized = error instanceof AiProviderError
        ? error
        : error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
          ? new AiProviderError('AI 응답 시간이 초과되었습니다. 잠시 후 다시 시도하세요.', 'AI_TIMEOUT', { retryable: true })
          : new AiProviderError('AI 서비스 연결 중 네트워크 오류가 발생했습니다. 잠시 후 다시 시도하세요.', 'AI_NETWORK_ERROR', { retryable: true });

      if (normalized.retryable && attempt === 0) {
        lastError = normalized;
        console.warn('[AI] transient request failure; retrying', { model, code: normalized.code });
        await wait(500);
        continue;
      }
      throw normalized;
    }
  }

  throw lastError ?? new AiProviderError('AI 요청을 완료하지 못했습니다.', 'AI_UNKNOWN_ERROR', { retryable: true });
}
