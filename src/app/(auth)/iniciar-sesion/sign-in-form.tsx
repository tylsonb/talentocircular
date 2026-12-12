'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { resendSignUpCode, signIn } from 'aws-amplify/auth';
import Link from 'next/link';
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
import { safeRedirectPath } from '@/lib/auth/redirect';
import { signInSchema, type SignInInput } from '@/lib/validations/auth';

function errorName(err: unknown): string {
  return err && typeof err === 'object' && 'name' in err
    ? String((err as { name?: unknown }).name)
    : '';
}

export function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({ resolver: zodResolver(signInSchema) });

  async function goToConfirm(email: string) {
    try {
      await resendSignUpCode({ username: email });
    } catch {
      // best effort: la página de confirmación permite reenviar el código
    }
    router.push(`/confirmar-correo?email=${encodeURIComponent(email)}`);
  }

  async function onSubmit(data: SignInInput) {
    setFormError(null);
    try {
      const { nextStep } = await signIn({
        username: data.email,
        password: data.password,
      });
      if (nextStep.signInStep === 'DONE') {
        router.replace(safeRedirectPath(searchParams.get('next')));
        router.refresh();
        return;
      }
      if (nextStep.signInStep === 'CONFIRM_SIGN_UP') {
        await goToConfirm(data.email);
        return;
      }
      setFormError('No pudimos completar el inicio de sesión.');
    } catch (err) {
      if (errorName(err) === 'UserNotConfirmedException') {
        await goToConfirm(data.email);
        return;
      }
      setFormError(mapAuthError(err));
    }
  }

  return (
    <main className="flex min-h-[70vh] items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Iniciar sesión</CardTitle>
          <CardDescription>Ingresa con tu correo y contraseña.</CardDescription>
        </CardHeader>
        <CardContent>
          {searchParams.get('restablecida') === '1' && (
            <p className="mb-4 text-sm text-green-700" role="status">
              Tu contraseña se actualizó. Inicia sesión con la nueva contraseña.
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
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'password-error' : undefined}
                {...register('password')}
              />
              {errors.password && (
                <p id="password-error" className="text-sm text-destructive" aria-live="polite">
                  {errors.password.message}
                </p>
              )}
            </div>
            {formError && (
              <p className="mb-4 text-sm text-destructive" role="alert">
                {formError}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Ingresando…' : 'Ingresar'}
            </Button>
          </form>
          <div className="mt-4 flex flex-col gap-1 text-sm">
            <Link href="/recuperar-contrasena" className="hover:underline">
              ¿Olvidaste tu contraseña?
            </Link>
            <Link href="/registro" className="hover:underline">
              ¿No tienes cuenta? Regístrate
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
