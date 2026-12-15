export type ErrorDetails = Record<string, unknown>;

/**
 * Base class for errors we expect and know how to turn into an HTTP response.
 * Anything that is *not* an AppError is treated as a bug and becomes a 500.
 *
 * `details` gets spread into the error body, so callers can attach things like
 * field-level messages or the current availability.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ErrorDetails = {},
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export type FieldErrors = Record<string, string>;

export class ValidationError extends AppError {
  constructor(fields: FieldErrors, message = 'Request validation failed') {
    super(400, 'VALIDATION_ERROR', message, { fields });
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(404, 'NOT_FOUND', message, details);
  }
}

export class ConflictError extends AppError {
  constructor(code: string, message: string, details?: ErrorDetails) {
    super(409, code, message, details);
  }
}

export class GoneError extends AppError {
  constructor(code: string, message: string, details?: ErrorDetails) {
    super(410, code, message, details);
  }
}
