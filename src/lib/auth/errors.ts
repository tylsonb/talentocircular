// Mapea errores de Cognito/Amplify a mensajes en español.
// UserNotConfirmedException la maneja quien llama (flujo de confirmación).
export function mapAuthError(err: unknown): string {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name)
      : '';

  switch (name) {
    case 'CodeMismatchException':
      return 'El código ingresado no es válido.';
    case 'ExpiredCodeException':
      return 'El código expiró. Solicita uno nuevo.';
    case 'NotAuthorizedException':
    case 'UserNotFoundException':
      // Mensaje idéntico para no revelar si el correo existe.
      return 'Correo o contraseña incorrectos.';
    case 'InvalidPasswordException':
      return 'La contraseña no cumple la política: mínimo 10 caracteres, una mayúscula, una minúscula y un número.';
    case 'LimitExceededException':
    case 'TooManyRequestsException':
      return 'Demasiados intentos. Espera un momento y vuelve a intentarlo.';
    default:
      return 'Ocurrió un error. Inténtalo de nuevo.';
  }
}
