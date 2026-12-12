import { Suspense } from 'react';
import { ConfirmEmailForm } from './confirm-email-form';

export default function ConfirmarCorreoPage() {
  return (
    <Suspense>
      <ConfirmEmailForm />
    </Suspense>
  );
}
