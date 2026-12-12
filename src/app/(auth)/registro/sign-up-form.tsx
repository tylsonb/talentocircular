'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { signUp } from 'aws-amplify/auth';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
import { signUpSchema, type SignUpInput } from '@/lib/validations/auth';

function errorName(err: unknown): string {
  return err && typeof err === 'object' && 'name' in err
    ? String((err as { name?: unknown }).name)
    : '';
}

export function SignUpForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema) });

  async function onSubmit(data: SignUpInput) {
    setFormError(null);
    try {
      await signUp({
        username: data.email,
        password: data.password,
        options: {
          userAttributes: { email: data.email },
          autoSignIn: true,
        },
      });
      router.push(
        `/confirmar-correo?email=${encodeURIComponent(data.email)}`,
      );
    } catch (err) {
      // TC-008.2: UsernameExistsException también va a confirmar-correo
      // con el mismo mensaje neutro; no se revela si el correo existe.
      if (errorName(err) === 'UsernameExistsException') {
        router.push(
          `/confirmar-correo?email=${encodeURIComponent(data.email)}`,
        );
        return;
      }
      setFormError(mapAuthError(err));
    }
  }

  return (
    <main className="flex min-h-[70vh] items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Crear cuenta</CardTitle>
          <CardDescription>
            Te enviaremos un código de verificación a tu correo.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                autoComplete="new-password"
                aria-invalid={!!errors.password}
                aria-describedby={
                  errors.password ? 'password-error' : 'password-hint'
                }
                {...register('password')}
              />
              <p id="password-hint" className="text-xs text-muted-foreground">
                Mínimo 10 caracteres, con mayúscula, minúscula y número.
              </p>
              {errors.password && (
                <p id="password-error" className="text-sm text-destructive" aria-live="polite">
                  {errors.password.message}
                </p>
              )}
            </div>
            <div className="mb-4 space-y-1">
              <Label htmlFor="confirmPassword">Confirmar contraseña</Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.confirmPassword}
                aria-describedby={
                  errors.confirmPassword ? 'confirm-error' : undefined
                }
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p id="confirm-error" className="text-sm text-destructive" aria-live="polite">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
            {formError && (
              <p className="mb-4 text-sm text-destructive" role="alert">
                {formError}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Creando cuenta…' : 'Registrarse'}
            </Button>
          </form>
          <p className="mt-4 text-sm">
            ¿Ya tienes cuenta?{' '}
            <Link href="/iniciar-sesion" className="hover:underline">
              Inicia sesión
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
