'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sparkles } from 'lucide-react';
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
  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pendingSkillId, setPendingSkillId] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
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
        const list = res.data
          .filter((s) => s.isActive)
          .map((s) => ({ id: s.id, name: s.name, categoryId: s.categoryId }));
        setSkills(list);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  // Aplica la habilidad elegida por la IA una vez que las opciones del
  // <select> ya están en el DOM (el efecto anterior corre antes del commit
  // y el valor se pierde en inputs no controlados).
  useEffect(() => {
    if (pendingSkillId && skills.some((s) => s.id === pendingSkillId)) {
      setValue('skillId', pendingSkillId);
      setPendingSkillId(null);
    }
  }, [skills, pendingSkillId, setValue]);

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

  async function draftWithAi() {
    setAiError(null);
    const text = aiText.trim();
    if (text.length < 5) {
      setAiError('Cuéntanos un poco más (mínimo 5 caracteres).');
      return;
    }
    setAiBusy(true);
    try {
      // Catálogo real: habilidades por categoría (consulta pública).
      const catalog = await Promise.all(
        categories.map(async (c) => {
          const res = await client.models.Skills.listSkillsByCategory({
            categoryId: c.id,
          });
          return {
            categoryName: c.name,
            skills: (res.data ?? [])
              .filter((s) => s.isActive)
              .map((s) => ({ id: s.id, name: s.name })),
          };
        }),
      );
      const res = await client.generations.draftPublication({
        kind: kind === 'offer' ? 'OFFER' : 'NEED',
        text,
        categories: JSON.stringify(catalog),
      });
      const d = res.data;
      if (res.errors?.length || !d || !d.title) {
        setAiError(
          'No pudimos redactar algo útil con ese texto. Puedes completar el formulario manualmente.',
        );
        return;
      }
      setValue('title', d.title ?? '');
      setValue('description', d.description ?? '');
      if (d.modality && ['ONLINE', 'IN_PERSON', 'HYBRID'].includes(d.modality)) {
        setValue('modality', d.modality);
      }
      if (d.hours) {
        setValue(kind === 'offer' ? 'estimatedHours' : 'expectedHours', d.hours);
      }
      if (kind === 'offer' && d.availability) {
        setValue('availability', d.availability);
      }
      if (kind === 'need' && d.deadlineDays) {
        const dt = new Date(Date.now() + d.deadlineDays * 86400_000);
        setValue('deadline', dt.toISOString().slice(0, 10));
      }
      // La habilidad debe existir en el catálogo real: por id exacto o,
      // como respaldo, por nombre normalizado (sin tildes, minúsculas).
      const norm = (s: string) =>
        s
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/gu, '')
          .toLowerCase()
          .trim();
      let skillCat = catalog.find((c) =>
        c.skills.some((s) => s.id === d.skillId),
      );
      let resolvedSkillId = d.skillId ?? null;
      if (!skillCat && d.skillName) {
        skillCat = catalog.find((c) =>
          c.skills.some((s) => norm(s.name) === norm(d.skillName!)),
        );
        resolvedSkillId =
          skillCat?.skills.find((s) => norm(s.name) === norm(d.skillName!))
            ?.id ?? null;
      }
      const catId =
        skillCat && categories.find((c) => c.name === skillCat.categoryName)?.id;
      if (catId) {
        setPendingSkillId(resolvedSkillId);
        setCategoryId(catId);
      }
    } catch {
      setAiError(
        'El asistente no está disponible ahora. Puedes completar el formulario manualmente.',
      );
    } finally {
      setAiBusy(false);
    }
  }

  const err = (n: string) =>
    (errors as Record<string, { message?: string } | undefined>)[n]?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      {/* Asistente de redacción (IA) */}
      <div className="rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-teal-50/50 p-4">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
          <Sparkles className="h-4 w-4" aria-hidden />
          Asistente de redacción
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Cuéntanos en tus palabras qué {kind === 'offer' ? 'ofreces' : 'necesitas'} y
          la IA redacta el borrador. Tú lo revisas antes de publicar.
        </p>
        <div className="relative mt-3">
          <textarea
            rows={2}
            maxLength={300}
            value={aiText}
            onChange={(e) => setAiText(e.target.value)}
            placeholder={
              kind === 'offer'
                ? 'Ej: hago logos y diseño para redes, puedo los fines de semana'
                : 'Ej: necesito ayuda con mi sitio web, idealmente este mes'
            }
            className="w-full rounded-md border bg-background px-3 py-2 pr-12 text-sm"
          />
          <span className="absolute bottom-2 right-2 text-[10px] text-muted-foreground">
            {aiText.length}/300
          </span>
        </div>
        {aiError && (
          <p className="mt-1.5 text-xs text-destructive" role="alert">
            {aiError}
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
          disabled={aiBusy}
          onClick={draftWithAi}
        >
          {aiBusy ? 'Redactando…' : 'Ayúdame a redactar'}
        </Button>
      </div>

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
