// design §9.2: AppSync reporta los errores de Lambda como
// errorType 'Lambda:Unhandled'; el código AppError viaja como prefijo
// 'CODE: …' en error.message. Este helper lo extrae de cualquiera de las dos
// fuentes.
const CODE_PREFIX = /^([A-Z][A-Z_]+)(?::|$)/;

export type GraphqlErrorLike = {
  errorType?: string | null;
  message?: string | null;
};

export function appErrorCode(err: unknown): string | null {
  if (!err || typeof err !== 'object') return null;
  const list = (err as { errors?: GraphqlErrorLike[] | null }).errors;
  const e: GraphqlErrorLike | null | undefined =
    list?.[0] ?? (err as GraphqlErrorLike);
  if (!e) return null;
  if (e.errorType && e.errorType !== 'Lambda:Unhandled') return e.errorType;
  const fromMessage = e.message?.match(CODE_PREFIX);
  if (fromMessage) return fromMessage[1];
  const fromType = e.errorType?.match(CODE_PREFIX);
  return fromType ? fromType[1] : null;
}
