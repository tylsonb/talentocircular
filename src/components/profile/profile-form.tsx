'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { client } from '@/lib/amplify/client';
import { appErrorCode } from '@/lib/api/errors';
import { profileSchema, type ProfileInput } from '@/lib/validations/marketplace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const CODE_MESSAGES: Record<string, string> = {
  CONFLICT: 'Ya tienes un perfil creado.',
  VALIDATION_ERROR: 'Revisa los campos del formulario.',
  UNAUTHENTICATED: 'Tu sesión expiró. Vuelve a iniciar sesión.',
  FORBIDDEN: 'No tienes permiso para esta acción.',
  USER_SUSPENDED: 'Tu cuenta está suspendida.',
};

export function ProfileForm({
  mode,
  initial,
}: {
  mode: 'create' | 'edit';
  initial?: Partial<ProfileInput>;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: initial,
  });

  async function onSubmit(data: ProfileInput) {
    setServerError(null);
    const payload = { ...data, portfolioUrl: data.portfolioUrl || undefined };
    const res =
      mode === 'create'
        ? await client.mutations.createMyProfile(payload)
        : await client.mutations.updateMyProfile(payload);
    if (res.errors?.length) {
      const code = appErrorCode(res);
      setServerError(
        (code && CODE_MESSAGES[code]) ??
          'No pudimos guardar tu perfil. Intenta nuevamente.',
      );
      return;
    }
    router.replace('/dashboard');
    router.refresh();
  }

  const field = (
    name: keyof ProfileInput,
    label: string,
    opts: { type?: string; placeholder?: string; textarea?: boolean } = {},
  ) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      {opts.textarea ? (
        <textarea
          id={name}
          rows={4}
          placeholder={opts.placeholder}
          aria-invalid={!!errors[name]}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
          className="rounded-md border bg-background px-3 py-2 text-sm"
          {...register(name)}
        />
      ) : (
        <Input
          id={name}
          type={opts.type ?? 'text'}
          placeholder={opts.placeholder}
          aria-invalid={!!errors[name]}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
          {...register(name)}
        />
      )}
      {errors[name] && (
        <p id={`${name}-error`} className="text-xs text-destructive" aria-live="polite">
          {errors[name]?.message}
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      {field('displayName', 'Nombre visible *', {
        placeholder: 'Cómo te verán los demás',
      })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('firstName', 'Nombre *')}
        {field('lastName', 'Apellido *')}
      </div>
      {field('bio', 'Cuéntanos sobre ti', {
        textarea: true,
        placeholder: 'Qué sabes hacer, qué te interesa intercambiar…',
      })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('city', 'Ciudad', { placeholder: 'Ej: Santiago' })}
        {field('commune', 'Comuna', { placeholder: 'Ej: Providencia' })}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="modality">Modalidad preferida</Label>
        <select
          id="modality"
          className="rounded-md border bg-background px-3 py-2 text-sm"
          {...register('modality')}
        >
          <option value="">Sin preferencia</option>
          <option value="ONLINE">Online</option>
          <option value="IN_PERSON">Presencial</option>
          <option value="HYBRID">Híbrida</option>
        </select>
      </div>
      {field('portfolioUrl', 'Portafolio (URL)', {
        type: 'url',
        placeholder: 'https://…',
      })}
      {field('phone', 'Teléfono', { type: 'tel', placeholder: '+56 9 …' })}
      {serverError && (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm" role="alert" aria-live="assertive">
          {serverError}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting
          ? 'Guardando…'
          : mode === 'create'
            ? 'Crear mi perfil'
            : 'Guardar cambios'}
      </Button>
    </form>
  );
}
