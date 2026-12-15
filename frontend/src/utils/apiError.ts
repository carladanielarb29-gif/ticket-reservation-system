import type { ApiErrorBody } from '../api/types';

export interface ParsedApiError {
  /** HTTP status, or null when the request never got a response. */
  status: number | null;
  code: string | null;
  message: string;
  fields: Record<string, string>;
  /** Anything else the API attached, e.g. `available` and `requested` on a 409. */
  details: Record<string, unknown>;
}

const GENERIC_MESSAGE = 'Something went wrong. Please try again.';
const NETWORK_MESSAGE = "We couldn't reach the server. Check your connection and try again.";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasApiErrorBody(data: unknown): data is ApiErrorBody {
  return isObject(data) && isObject(data.error) && typeof data.error.message === 'string';
}

/**
 * Normalises whatever RTK Query hands us (an HTTP error with our JSON body,
 * a network failure, or a serialized JS error) into one shape the UI can render.
 */
export function parseApiError(error: unknown): ParsedApiError {
  const base: ParsedApiError = { status: null, code: null, message: GENERIC_MESSAGE, fields: {}, details: {} };
  if (!isObject(error)) return base;

  if (typeof error.status === 'number') {
    if (!hasApiErrorBody(error.data)) {
      return { ...base, status: error.status, message: `Request failed (${error.status}). Please try again.` };
    }
    const { code, message, fields, ...details } = error.data.error;
    return { status: error.status, code, message, fields: fields ?? {}, details };
  }

  if (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR') {
    return { ...base, code: 'NETWORK_ERROR', message: NETWORK_MESSAGE };
  }

  if (typeof error.message === 'string' && error.message) {
    return { ...base, message: error.message };
  }

  return base;
}
