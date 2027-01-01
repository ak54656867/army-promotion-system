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
  const detail = root.detail && typeof root.detail === 'object'
    ? root.detail as Record<string, unknown>
    : {};
  const detailError = detail.error && typeof detail.error === 'object'
    ? detail.error as Record<string, unknown>
    : {};
  const providerCode = String(
    providerError.code ??
    (typeof detail.error === 'string' ? detail.error : undefined) ??
    detailError.code ??
    root.code ??
    providerError.type ??
    ''
  );
  const providerMessage = String(
    providerError.message ??
    detail.message ??
    (typeof root.detail === 'string' ? root.detail : undefined) ??
    root.message ??
    ''
  ).replace(/[\r\n]+/g, ' ').slice(0, 500);
  const detailText = [providerCode, providerMessage].filter(Boolean).join(' — ');
  const retryableHint = typeof detail.retryable === 'boolean'
    ? detail.retryable
    : typeof root.retryable === 'boolean'
      ? root.retryable
      : undefined;

  if (status === 401) {
    return new AiProviderError(
      'PleumRouter가 API 키를 인증하지 못했습니다(HTTP 401). 키가 만료·폐기·비활성화되었거나 요청에 전달된 값이 유효하지 않을 수 있습니다. 코드에서는 키를 재발급하지 않으며, PleumRouter 키 상태와 Cloudflare Secret 연결을 확인해야 합니다.',
      'AI_API_KEY_INVALID',
      { status },
    );
  }
  if (status === 403) {
    const message = providerCode === 'ip_blocked' || providerCode === 'origin_locked'
      ? 'PleumRouter가 요청 출처를 차단했습니다. 기존 API 키의 IP 허용 목록 또는 Origin 제한을 확인하세요.'
      : providerCode === 'workspace_budget_exceeded'
        ? 'PleumRouter 워크스페이스 사용 한도에 도달했습니다. 워크스페이스 관리자가 한도를 확인해야 합니다.'
        : providerCode === 'xborder_training_consent_required'
          ? '선택한 모델 제공자에 필요한 데이터 처리 동의가 설정되지 않았습니다. PleumRouter 설정을 확인하세요.'
          : providerCode === 'guardrail_blocked'
            ? 'PleumRouter 정책 필터가 평가 요청을 차단했습니다. 신청서 입력 내용과 정책 설정을 확인하세요.'
            : 'PleumRouter가 키 인증 이후 호출 권한을 거부했습니다. 기존 키의 chat 권한, IP 허용 목록, 워크스페이스 제한을 확인하세요.';
    return new AiProviderError(message, 'AI_ACCESS_FORBIDDEN', { status });
  }
  if (status === 402) {
    const message = providerCode === 'monthly_budget_exceeded'
      ? 'PleumRouter API 키의 월간 예산 한도를 초과했습니다. 키 설정에서 예산 한도를 확인하세요.'
      : providerCode === 'monthly_token_quota_exceeded'
        ? 'PleumRouter API 키의 월간 토큰 한도를 초과했습니다. 키 설정에서 토큰 한도를 확인하세요.'
        : providerCode === 'request_exceeds_credits'
          ? '현재 크레딧으로는 이 평가 요청의 최대 비용을 감당할 수 없습니다. 사용량 한도 또는 크레딧을 확인하세요.'
          : 'PleumRouter 크레딧 또는 결제 한도에 도달했습니다. 결제 잔액과 API 키의 예산·토큰 한도를 확인하세요.';
    return new AiProviderError(message, 'AI_BILLING_LIMIT', { status });
  }
  if (status === 400 && /model.*(allow|허용|지원)|allowed.*model|model_not_allowed/i.test(`${providerCode} ${providerMessage}`)) {
    return new AiProviderError(
      `설정된 모델이 API 키의 허용 모델 목록에 없거나 지원되지 않습니다. PleumRouter의 모델 목록과 키의 allowed_models를 확인하세요. ${detailText}`.trim(),
      'AI_MODEL_NOT_ALLOWED',
      { status },
    );
  }
  if (status === 404 || providerCode.includes('model_not_found')) {
    return new AiProviderError(
      `설정된 AI 모델을 찾을 수 없습니다. AI_STAGE1_MODEL 또는 AI_INTERVIEW_MODEL을 PleumRouter에서 제공하는 모델 ID로 확인하세요. ${detailText}`.trim(),
      'AI_MODEL_NOT_FOUND',
      { status },
    );
  }
  if (status === 400 || status === 422) {
    return new AiProviderError(
      `PleumRouter가 평가 요청 형식을 거부했습니다 (HTTP ${status}). 모델 ID와 요청 파라미터를 확인하세요. ${detailText}`.trim(),
      'AI_INVALID_REQUEST',
      { status },
    );
  }
  if (status === 413) {
    return new AiProviderError('AI 평가 요청 데이터가 공급자 허용 크기를 초과했습니다. 신청서 또는 면접 기록의 입력 길이를 줄여야 합니다.', 'AI_PAYLOAD_TOO_LARGE', { status });
  }
  if (status === 429) {
    return new AiProviderError(
      'PleumRouter 요청 한도에 도달했습니다. Retry-After 이후 다시 시도하세요.',
      'AI_RATE_LIMITED',
      { status, retryable: true },
    );
  }
  if (status === 408 || status === 409 || status >= 500) {
    return new AiProviderError(
      `PleumRouter 서비스가 일시적으로 응답하지 않습니다. ${detailText}`.trim(),
      providerCode || 'AI_PROVIDER_UNAVAILABLE',
      { status, retryable: retryableHint ?? (status !== 503) },
    );
  }
  return new AiProviderError(
    `PleumRouter 요청이 거부되었습니다 (HTTP ${status}). ${detailText || '응답 본문에 오류 설명이 없습니다.'}`,
    providerCode || 'AI_REQUEST_REJECTED',
    { status, retryable: retryableHint ?? false },
  );
}

export async function callOpenAiJson(options: {
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  model: string;
  timeoutMs?: number;
}): Promise<OpenAiJson> {
  // Accept the raw plm_ key as well as common dashboard copy formats
  // ("Bearer plm_..." or a quoted value). Never log or expose the credential.
  const configuredApiKey = process.env.AI_API_KEY ?? '';
  let apiKey = configuredApiKey.replace(/^\\uFEFF/, '').trim();
  if ((apiKey.startsWith('"') && apiKey.endsWith('"')) || (apiKey.startsWith("'") && apiKey.endsWith("'"))) {
    apiKey = apiKey.slice(1, -1).trim();
  }
  apiKey = apiKey.replace(/^Bearer\\s+/i, '').trim();

  if (!apiKey) {
    throw new AiProviderError(
      'AI_API_KEY가 Cloudflare Worker Secret에 설정되지 않았습니다.',
      'AI_API_KEY_MISSING',
    );
  }
  if (!apiKey.startsWith('plm_')) {
    const looksLikeProvisioningKey = apiKey.startsWith('plmk_');
    throw new AiProviderError(
      looksLikeProvisioningKey
        ? 'Cloudflare AI_API_KEY에 plmk_ 프로비저닝 키가 설정되어 있습니다. PleumRouter 추론 요청에는 plm_ API 키를 사용해야 합니다.'
        : 'Cloudflare AI_API_KEY 형식이 올바르지 않습니다. PleumRouter 추론 키는 plm_로 시작해야 하며, Bearer 접두사는 코드에서 자동 처리합니다.',
      'AI_API_KEY_FORMAT_INVALID',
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
            ? (payload as Record<string, unknown>).detail ?? (payload as Record<string, unknown>).error ?? (payload as Record<string, unknown>).message ?? 'unknown'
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
