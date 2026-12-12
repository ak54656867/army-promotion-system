# AI evaluation operations

## Models

The application uses these server-only environment variables:

- `AI_API_KEY`: OpenAI API key (required for live AI evaluation).
- `AI_STAGE1_MODEL`: model for stage-one document evaluation; defaults to `gpt-4.1`.
- `AI_INTERVIEW_MODEL`: model for interview question generation, adaptive follow-ups and transcript evaluation; defaults to `gpt-4.1`.

The legacy `AI_MODEL` setting is no longer used by these two evaluation engines. Model availability and account access are controlled by the OpenAI project attached to `AI_API_KEY`.

## Stage-one document review

- The AI scores the four evidence-based sections only: discipline record, promotion reason, duty history and post-transfer achievements.
- The AI may suggest a commander-opinion score from the submitted commander opinion text, but the reviewer must verify and may change it. Only the reviewer-confirmed score enters the official total.
- Missing discipline records are not interpreted as a clean record. The AI draft flags the missing information and the reviewer must enter the official lookup result before finalizing stage one.
- Evidence URLs are recorded as submitted references. The AI does not claim it opened or verified their contents.
- Invalid model scores or missing rationales fail the AI draft rather than being silently rounded to a nearby score.
- AI confidence is a model-reported review hint, not a calibrated probability or a guarantee of correctness.

## Reliability and troubleshooting

- All OpenAI calls use one server-side client with bounded timeout and one retry for transient network, rate-limit, and provider errors.
- Provider authentication, model-name, quota/rate-limit, timeout, truncated-output, and invalid-JSON failures are reported with distinct safe error codes; API keys and applicant text are never included in diagnostic logs.
- When personalized-question generation or follow-up generation fails, the interview continues with a labelled fallback question. The question reference makes the fallback visible to reviewers.
- When transcript evaluation fails, the session is marked `FAILED`; its zero value is an unevaluated placeholder, not a candidate score.

## Stage-two interview

- Two common questions are selected from the question pool.
- Two personalized questions are generated from the applicant's submitted record when the model is available. If generation fails, the system uses clearly labelled fallback questions based on the submitted text.
- The model may ask one targeted follow-up per main question. It receives the question and prior exchange, and should ask only when a material point remains unclear.
- Transcript scoring uses the rubric and the complete transcript. Answer length, spelling, style, tab switches and paste-block events are not automatic score deductions.
- If AI scoring fails or returns invalid scores, the displayed zero is explicitly marked as an unevaluated placeholder. Human reviewers still submit independent scores.

## Decision authority

AI output is advisory. Human reviewers submit independent stage-two scores, and the designated human approvers make the final promotion decision.
