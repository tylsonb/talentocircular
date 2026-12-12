'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  autoSignIn,
  confirmSignUp,
  resendSignUpCode,
} from 'aws-amplify/auth';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { mapAuthError } from '@/lib/auth/errors';
import {
  confirmEmailSchema,
  type ConfirmEmailInput,
} from '@/lib/validations/auth';

const NEUTRAL_MESSAGE =
  'Si el correo es válido, te enviamos un código de verificación.';

export function ConfirmEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(NEUTRAL_MESSAGE);
  const [resending, setResending] = useState(false);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ConfirmEmailInput>({
    resolver: zodResolver(confirmEmailSchema),
    defaultValues: { email: searchParams.get('email') ?? '' },
  });

  async function onSubmit(data: ConfirmEmailInput) {
    setFormError(null);
    setNotice(null);
    try {
      await confirmSignUp({
        username: data.email,
        confirmationCode: data.code,
      });
    } catch (err) {
      setFormError(mapAuthError(err));
      return;
    }
    try {
      const { nextStep } = await autoSignIn();
      if (nextStep.signInStep === 'DONE') {
        router.refresh();
        router.replace('/onboarding');
        return;
      }
    } catch {
      // sin sesión automática → login manual
    }
    router.replace('/iniciar-sesion');
  }

  async function onResend() {
    setFormError(null);
    const email = getValues('email');
    setResending(true);
    try {
      await resendSignUpCode({ username: email });
    } catch {
      // mensaje neutro: no se revela si el correo existe
    } finally {
      setResending(false);
      setNotice(NEUTRAL_MESSAGE);
    }
  }

  return (
    <main className="flex min-h-[70vh] items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Confirmar correo</CardTitle>
          <CardDescription>
            Ingresa el código de 6 dígitos que enviamos a tu correo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {notice && (
            <p className="mb-4 text-sm text-muted-foreground" role="status" aria-live="polite">
              {notice}
            </p>
          )}
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="mb-4 space-y-1">
              <Label htmlFor="email">Correo electrónico</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...register('email')}
              />
              {errors.email && (
                <p id="email-error" className="text-sm text-destructive" aria-live="polite">
                  {errors.email.message}
                </p>
              )}
            </div>
            <div className="mb-4 space-y-1">
              <Label htmlFor="code">Código de verificación</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                aria-invalid={!!errors.code}
                aria-describedby={errors.code ? 'code-error' : undefined}
                {...register('code')}
              />
              {errors.code && (
                <p id="code-error" className="text-sm text-destructive" aria-live="polite">
                  {errors.code.message}
                </p>
              )}
            </div>
            {formError && (
              <p className="mb-4 text-sm text-destructive" role="alert">
                {formError}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Confirmando…' : 'Confirmar'}
            </Button>
          </form>
          <Button
            type="button"
            variant="link"
            className="mt-2 px-0"
            onClick={onResend}
            disabled={resending}
          >
            {resending ? 'Reenviando…' : 'Reenviar código'}
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
