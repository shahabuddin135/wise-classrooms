/**
 * Canonical error codes shared by server actions / route handlers and mapped to
 * UI treatments on the client (see contract_index error conventions).
 */
export type ErrorCode =
  | "UNAUTHENTICATED" // 401
  | "REAUTH_REQUIRED" // 401 (recent reauth needed)
  | "FORBIDDEN" // 403
  | "NOT_FOUND" // 404
  | "CONFLICT" // 409
  | "VALIDATION_ERROR" // 422
  | "RATE_LIMITED" // 429
  | "SERVER_ERROR"; // 500

const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  REAUTH_REQUIRED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION_ERROR: 422,
  RATE_LIMITED: 429,
  SERVER_ERROR: 500,
};

export class AppError extends Error {
  code: ErrorCode;
  fieldErrors?: Record<string, string[]>;

  constructor(
    code: ErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.fieldErrors = fieldErrors;
  }

  get status(): number {
    return HTTP_STATUS[this.code];
  }
}

/** Discriminated result returned by server actions to clients. */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: ErrorCode;
      message: string;
      fieldErrors?: Record<string, string[]>;
    };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(error: AppError): ActionResult<never> {
  return {
    ok: false,
    code: error.code,
    message: error.message,
    fieldErrors: error.fieldErrors,
  };
}

/**
 * Wrap a server action body so thrown AppErrors become typed failures and
 * unexpected errors become a generic SERVER_ERROR (never leaking internals).
 */
export async function actionGuard<T>(
  fn: () => Promise<T>
): Promise<ActionResult<T>> {
  try {
    return ok(await fn());
  } catch (err) {
    if (err instanceof AppError) return fail(err);
    console.error("Unhandled action error:", err);
    return {
      ok: false,
      code: "SERVER_ERROR",
      message: "Something went wrong. Please try again.",
    };
  }
}

export { HTTP_STATUS };
