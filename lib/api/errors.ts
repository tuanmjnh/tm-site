export type TmErrorCode =
  | 'UPSTREAM_UNAVAILABLE'
  | 'UPSTREAM_TIMEOUT'
  | 'INVALID_CONTRACT'
  | 'NOT_FOUND'
  | 'UNCONFIGURED'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export class TmApiError extends Error {
  readonly code: TmErrorCode;
  readonly status: number;
  readonly requestId: string;

  constructor(
    code: TmErrorCode,
    message: string,
    status: number,
    requestId: string
  ) {
    super(message);
    this.name = 'TmApiError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}

export interface SafeErrorPayload {
  error: {
    code: TmErrorCode;
    message: string;
    requestId: string;
  };
}

export function toSafeErrorPayload(
  err: unknown,
  requestId: string
): { status: number; body: SafeErrorPayload } {
  if (err instanceof TmApiError) {
    return {
      status: err.status,
      body: {
        error: {
          code: err.code,
          message: err.message,
          requestId: err.requestId || requestId,
        },
      },
    };
  }
  return {
    status: 500,
    body: {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Không thể xử lý yêu cầu vào lúc này. Vui lòng thử lại sau.',
        requestId,
      },
    },
  };
}

export function redactSensitiveText(input: string): string {
  return input
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/(token|secret|password|apikey)=([^&\s]+)/gi, '$1=[REDACTED]');
}
