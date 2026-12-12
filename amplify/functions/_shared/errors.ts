// design §9.2: errores tipados. AppSync usa el `name` del error lanzado por la
// Lambda como `errorType` de GraphQL.
export type AppErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'CONFLICT'
  | 'INVALID_STATE_TRANSITION'
  | 'USER_SUSPENDED'
  | 'RATE_LIMITED'
  | 'NOT_IMPLEMENTED';

export class AppError extends Error {
  readonly details?: unknown;

  constructor(code: AppErrorCode, details?: unknown) {
    super(details ? `${code}: ${JSON.stringify(details)}` : code);
    this.name = code;
    this.details = details;
  }
}
