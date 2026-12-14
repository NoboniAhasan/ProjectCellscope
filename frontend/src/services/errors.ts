import type { ApiError } from '../types';

export class ApiException extends Error implements ApiError {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function errorMessage(e: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (e instanceof Error && e.message) return e.message;
  return fallback;
}

export const isForbidden = (e: unknown) => e instanceof ApiException && e.status === 403;
export const isNotFound = (e: unknown) => e instanceof ApiException && e.status === 404;
