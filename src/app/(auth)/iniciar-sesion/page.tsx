import { Suspense } from 'react';
import { SignInForm } from './sign-in-form';

export default function IniciarSesionPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
