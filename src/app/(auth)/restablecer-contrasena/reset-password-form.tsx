'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { confirmResetPassword } from 'aws-amplify/auth';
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
  resetPasswordSchema,
  type ResetPasswordInput,
} from '@/lib/validations/auth';

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: searchParams.get('email') ?? '' },
  });

  async function onSubmit(data: ResetPasswordInput) {
    setFormError(null);
    try {
      await confirmResetPassword({
        username: data.email,
        confirmationCode: data.code,
        newPassword: data.password,
      });
      router.replace('/iniciar-sesion?restablecida=1');
    } catch (err) {
      setFormError(mapAuthError(err));
    }
  }

  return (
    <main className="flex min-h-[70vh] items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Restablecer contraseña</CardTitle>
          <CardDescription>
            Si el correo es válido, te enviamos un código. Ingrésalo con tu
            nueva contraseña.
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
            <div className="mb-4 space-y-1">
              <Label htmlFor="password">Nueva contraseña</Label>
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
              {isSubmitting ? 'Actualizando…' : 'Restablecer contraseña'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
