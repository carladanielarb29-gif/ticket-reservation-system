import type { ErrorRequestHandler, RequestHandler } from 'express';

import { AppError, NotFoundError } from '../errors/AppError';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.path} does not exist`));
};

// body-parser tags its errors with a `type`; these are client mistakes, not bugs.
function bodyParserErrorType(err: unknown): string | undefined {
  return typeof err === 'object' && err !== null ? (err as { type?: string }).type : undefined;
}

/**
 * Every error leaves the API in the same shape:
 *
 *   { "error": { "code": "SOME_CODE", "message": "Human readable", ...details } }
 *
 * Unknown errors are logged and turned into a generic 500 so we never leak
 * stack traces or SQL to the client.
 */
export function createErrorHandler(logger: Pick<Console, 'error'> = console): ErrorRequestHandler {
  return (err, _req, res, _next) => {
    if (err instanceof AppError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message, ...err.details } });
      return;
    }

    const parserError = bodyParserErrorType(err);
    if (parserError === 'entity.parse.failed') {
      res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } });
      return;
    }
    if (parserError === 'entity.too.large') {
      res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' } });
      return;
    }

    logger.error('Unhandled error', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side' } });
  };
}
