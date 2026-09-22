/**
 * What a person reads when the model can't answer.
 *
 * Provider failures reach us wrapped: after its retries the AI SDK throws an
 * AI_RetryError whose `lastError` holds the real response. Reading only the
 * outer error turned "you've used today's allowance" into "something went
 * wrong", which sends people off to retry something that can't work for
 * hours. So the real cause is unwrapped first, then named in plain words.
 */

type ApiError = {
  statusCode?: number;
  responseBody?: string;
  message?: string;
  lastError?: ApiError;
  errors?: ApiError[];
};

/** The innermost provider error, whatever wraps it. */
function cause(err: unknown): ApiError {
  let e = (err ?? {}) as ApiError;
  for (let i = 0; i < 5 && e.lastError; i++) e = e.lastError;
  return e;
}

export function friendlyError(err: unknown): string {
  const inner = cause(err);
  const status = inner.statusCode ?? (err as ApiError)?.statusCode;
  const text = `${inner.message ?? ""} ${inner.responseBody ?? ""} ${(err as ApiError)?.message ?? ""}`;

  if (status === 429 && /per day|\bTPD\b|\bRPD\b|daily/i.test(text)) {
    return "The assistant has used up today's allowance. It will work again later today. If this keeps happening, let your teacher know.";
  }
  if (status === 429) return "The assistant is busy right now. Try again in a minute.";
  if (status === 401 || status === 403) return "The assistant isn't configured correctly. Let your teacher know.";
  if (status === 404) return "The assistant's model isn't available. Let your teacher know.";
  if (/tool call validation failed/i.test(text)) return "The assistant tripped over a lookup. Ask again, perhaps a little differently.";
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|timeout|Cannot connect/i.test(text)) {
    return "Couldn't reach the assistant. Check your connection and try again.";
  }
  return "Something went wrong while answering. Try again.";
}
