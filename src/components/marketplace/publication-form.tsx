'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { client } from '@/lib/amplify/client';
import { appErrorCode } from '@/lib/api/errors';
import { needSchema, offerSchema } from '@/lib/validations/marketplace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Skill = { id: string; name: string; categoryId: string };
type Category = { id: string; name: string };

const CODE_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Revisa los campos del formulario.',
  UNAUTHENTICATED: 'Tu sesión expiró. Vuelve a iniciar sesión.',
  FORBIDDEN: 'No tienes permiso para esta acción.',
  NOT_FOUND: 'La habilidad seleccionada ya no existe.',
};

export function PublicationForm({
  kind,
  categories,
}: {
  kind: 'offer' | 'need';
  categories: Category[];
}) {
  const router = useRouter();
  const schema = kind === 'offer' ? offerSchema : needSchema;
  const [skills, setSkills] = useState<Skill[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, unknown>>({
    // Unión offerSchema | needSchema: el resolver de zod valida en tiempo de
    // ejecución; los campos se tipan de forma laxa para compartir el layout.
    resolver: zodResolver(schema) as never,
  });

  const [categoryId, setCategoryId] = useState('');
  const skillId = watch('skillId');

  useEffect(() => {
    if (!categoryId) {
      setSkills([]);
      return;
    }
    let cancelled = false;
    client.models.Skills.listSkillsByCategory({ categoryId }).then((res) => {
      if (!cancelled && res.data) {
        setSkills(
          res.data
            .filter((s) => s.isActive)
            .map((s) => ({ id: s.id, name: s.name, categoryId: s.categoryId })),
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  async function onSubmit(data: Record<string, unknown>) {
    setServerError(null);
    const res =
      kind === 'offer'
        ? await client.mutations.createOffer(data as never)
        : await client.mutations.createNeed(data as never);
    if (res.errors?.length) {
      const code = appErrorCode(res);
      setServerError(
        (code && CODE_MESSAGES[code]) ?? 'No pudimos publicar. Intenta nuevamente.',
      );
      return;
    }
    router.replace(kind === 'offer' ? '/mis-ofertas' : '/mis-necesidades');
    router.refresh();
  }

  const err = (n: string) =>
    (errors as Record<string, { message?: string } | undefined>)[n]?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="categoryId">Categoría *</Label>
          <select
            id="categoryId"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-md border bg-background px-3 py-2 text-sm"
          >
            <option value="">Selecciona…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="skillId">Habilidad *</Label>
          <select
            id="skillId"
            aria-invalid={!!err('skillId')}
            className="rounded-md border bg-background px-3 py-2 text-sm"
            {...register('skillId')}
            disabled={!categoryId || skills.length === 0}
          >
            <option value="">
              {!categoryId
                ? 'Primero elige categoría'
                : skills.length === 0
                  ? 'Cargando…'
                  : 'Selecciona…'}
            </option>
            {skills.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {err('skillId') && (
            <p className="text-xs text-destructive" aria-live="polite">
              {err('skillId')}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="title">Título *</Label>
        <Input id="title" aria-invalid={!!err('title')} {...register('title')} />
        {err('title') && (
          <p className="text-xs text-destructive" aria-live="polite">
            {err('title')}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="description">Descripción *</Label>
        <textarea
          id="description"
          rows={4}
          aria-invalid={!!err('description')}
          className="rounded-md border bg-background px-3 py-2 text-sm"
          {...register('description')}
        />
        {err('description') && (
          <p className="text-xs text-destructive" aria-live="polite">
            {err('description')}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="modality">Modalidad *</Label>
          <select
            id="modality"
            aria-invalid={!!err('modality')}
            className="rounded-md border bg-background px-3 py-2 text-sm"
            {...register('modality')}
          >
            <option value="">Selecciona…</option>
            <option value="ONLINE">Online</option>
            <option value="IN_PERSON">Presencial</option>
            <option value="HYBRID">Híbrida</option>
          </select>
          {err('modality') && (
            <p className="text-xs text-destructive" aria-live="polite">
              {err('modality')}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="city">Ciudad</Label>
          <Input id="city" {...register('city')} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="commune">Comuna</Label>
          <Input id="commune" {...register('commune')} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={kind === 'offer' ? 'estimatedHours' : 'expectedHours'}>
            Horas {kind === 'offer' ? 'estimadas' : 'esperadas'} *
          </Label>
          <Input
            id={kind === 'offer' ? 'estimatedHours' : 'expectedHours'}
            type="number"
            min="0.5"
            step="0.5"
            aria-invalid={!!err(kind === 'offer' ? 'estimatedHours' : 'expectedHours')}
            {...register(kind === 'offer' ? 'estimatedHours' : 'expectedHours')}
          />
          {err(kind === 'offer' ? 'estimatedHours' : 'expectedHours') && (
            <p className="text-xs text-destructive" aria-live="polite">
              {err(kind === 'offer' ? 'estimatedHours' : 'expectedHours')}
            </p>
          )}
        </div>
        {kind === 'need' && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="deadline">Fecha límite *</Label>
            <Input
              id="deadline"
              type="date"
              aria-invalid={!!err('deadline')}
              {...register('deadline')}
            />
            {err('deadline') && (
              <p className="text-xs text-destructive" aria-live="polite">
                {err('deadline')}
              </p>
            )}
          </div>
        )}
      </div>

      {kind === 'offer' && (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="availability">Disponibilidad</Label>
            <Input
              id="availability"
              placeholder="Ej: tardes entre semana"
              {...register('availability')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="requirements">Requisitos</Label>
            <Input
              id="requirements"
              placeholder="Ej: traer tu propio material"
              {...register('requirements')}
            />
          </div>
        </>
      )}

      {serverError && (
        <p
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"
          role="alert"
          aria-live="assertive"
        >
          {serverError}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting || !skillId}>
        {isSubmitting
          ? 'Publicando…'
          : `Publicar ${kind === 'offer' ? 'oferta' : 'necesidad'}`}
      </Button>
    </form>
  );
}
