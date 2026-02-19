/** Typed HTTP error that carries an HTTP status code and a machine-readable code. */
export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const Errors = {
  badRequest:    (msg: string) => new HttpError(400, 'BAD_REQUEST', msg),
  unauthorized:  (msg: string) => new HttpError(401, 'UNAUTHORIZED', msg),
  forbidden:     (msg: string) => new HttpError(403, 'FORBIDDEN', msg),
  notFound:      (msg: string) => new HttpError(404, 'NOT_FOUND', msg),
  conflict:      (msg: string) => new HttpError(409, 'CONFLICT', msg),
  internal:      (msg: string) => new HttpError(500, 'INTERNAL_ERROR', msg),
};
