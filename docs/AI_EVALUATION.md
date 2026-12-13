# AI evaluation operations

## Models

The application uses these server-only environment variables:

- `AI_API_KEY`: provider API key (required for live AI evaluation; for PleumRouter, use its `plm_...` key).
- `AI_BASE_URL`: OpenAI-compatible API base URL; defaults to `https://api.openai.com/v1`. For PleumRouter, set `https://apirouter.pleum.ai/v1`.
- `AI_STAGE1_MODEL`: model for stage-one document evaluation; defaults to `gpt-4.1-mini`.
- `AI_INTERVIEW_MODEL`: model for interview question generation, adaptive follow-ups and transcript evaluation; defaults to `gpt-4.1-mini`.

The legacy `AI_MODEL` setting is no longer used by these two evaluation engines. Model availability and account access are controlled by the configured API provider and key.

## Stage-one document review

- The AI scores the four evidence-based sections only: discipline record, promotion reason, duty history and post-transfer achievements.
- The commander opinion score is copied from the human-entered score; the AI does not invent or replace it.
- Missing discipline records are not interpreted as a clean record. The AI draft flags the missing information and the reviewer must enter the official lookup result before finalizing stage one.
- Evidence URLs are recorded as submitted references. The AI does not claim it opened or verified their contents.
- Invalid model scores or missing rationales fail the AI draft rather than being silently rounded to a nearby score.
- AI confidence is a model-reported review hint, not a calibrated probability or a guarantee of correctness.

## Stage-two interview

- Two common questions are selected from the question pool.
- Two personalized questions are generated from the applicant's submitted record when the model is available. If generation fails, the system uses clearly labelled fallback questions based on the submitted text.
- The model may ask one targeted follow-up per main question. It receives the question and prior exchange, and should ask only when a material point remains unclear.
- Transcript scoring uses the rubric and the complete transcript. Answer length, spelling, style, tab switches and paste-block events are not automatic score deductions.
- If AI scoring fails or returns invalid scores, the displayed zero is explicitly marked as an unevaluated placeholder. Human reviewers still submit independent scores.

## Decision authority

AI output is advisory. Human reviewers submit independent stage-two scores, and the designated human approvers make the final promotion decision.
