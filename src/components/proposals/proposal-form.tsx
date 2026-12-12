'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { ArrowLeftRight, Sparkles } from 'lucide-react';
import { client } from '@/lib/amplify/client';
import { appErrorCode } from '@/lib/api/errors';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const CODE_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Revisa los campos del formulario.',
  UNAUTHENTICATED: 'Tu sesión expiró. Vuelve a iniciar sesión.',
  FORBIDDEN: 'No puedes proponer sobre esa publicación.',
  NOT_FOUND: 'La publicación ya no está disponible.',
  CONFLICT: 'Ya tienes una propuesta pendiente con esta persona.',
};

export type TheirPublication = {
  id: string;
  kind: 'offer' | 'need';
  title: string;
  hours: number | null;
  ownerId: string;
  ownerDisplayName: string | null;
};

export type MyOffer = { id: string; title: string | null; estimatedHours: number | null };

type FormValues = {
  myOfferId: string;
  offeredTitle: string;
  offeredHours: number;
  modality: string;
  dueDate: string;
  message: string;
  conditions: string;
};

export function ProposalForm({
  their,
  myOffers,
  preselectMyOfferId,
}: {
  their: TheirPublication;
  myOffers: MyOffer[];
  preselectMyOfferId?: string;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      myOfferId: preselectMyOfferId ?? '',
      offeredTitle: '',
      offeredHours: myOffers.find((o) => o.id === preselectMyOfferId)?.estimatedHours ?? 1,
      modality: '',
      dueDate: '',
      message: '',
      conditions: '',
    },
  });
  const selectedMyOffer = watch('myOfferId');

  async function onSubmit(v: FormValues) {
    setServerError(null);
    const mine = myOffers.find((o) => o.id === v.myOfferId);
    const res = await client.mutations.createProposal({
      receiverId: their.ownerId,
      senderOfferId: v.myOfferId || null,
      receiverOfferId: their.kind === 'offer' ? their.id : null,
      requestedNeedId: their.kind === 'need' ? their.id : null,
      message: v.message || null,
      terms: JSON.stringify({
        offered: {
          title: mine?.title ?? v.offeredTitle,
          hours: Number(v.offeredHours) || 1,
        },
        requested: {
          title: their.title,
          hours: their.hours ?? 1,
        },
        modality: v.modality || null,
        dueDate: v.dueDate || null,
        conditions: v.conditions || null,
      }),
    });
    if (res.errors?.length) {
      const code = appErrorCode(res);
      setServerError(
        (code && CODE_MESSAGES[code]) ?? 'No pudimos enviar la propuesta.',
      );
      return;
    }
    router.replace('/propuestas');
    router.refresh();
  }

  async function suggestWithAi() {
    setAiError(null);
    setAiBusy(true);
    try {
      const v = watch();
      const mine = myOffers.find((o) => o.id === v.myOfferId);
      // Solo campos públicos: nunca email/teléfono/apellidos.
      const res = await client.generations.draftProposal({
        myPublication: JSON.stringify({
          title: mine?.title ?? v.offeredTitle,
          hours: mine?.estimatedHours ?? v.offeredHours,
        }),
        theirPublication: JSON.stringify({
          title: their.title,
          hours: their.hours,
          kind: their.kind,
        }),
        counterpartFirstName: their.ownerDisplayName?.split(' ')[0] ?? null,
      });
      const d = res.data;
      if (res.errors?.length || !d) {
        setAiError('El asistente no pudo sugerir una propuesta. Complétala manualmente.');
        return;
      }
      if (d.message) setValue('message', d.message);
      if (d.offeredTitle) setValue('offeredTitle', d.offeredTitle);
      if (d.offeredHours) setValue('offeredHours', d.offeredHours);
      if (d.conditions) setValue('conditions', d.conditions);
      if (d.dueInDays) {
        const dt = new Date(Date.now() + d.dueInDays * 86400_000);
        setValue('dueDate', dt.toISOString().slice(0, 10));
      }
    } catch {
      setAiError('El asistente no está disponible ahora. Complétala manualmente.');
    } finally {
      setAiBusy(false);
    }
  }

  const err = (n: keyof FormValues) => errors[n]?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
      {/* Lo que se intercambia */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border bg-muted/30 p-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-emerald-600">
            Tú ofreces
          </p>
          <select
            id="myOfferId"
            className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
            {...register('myOfferId', {
              onChange: (e) => {
                const mine = myOffers.find((o) => o.id === e.target.value);
                if (mine?.estimatedHours) setValue('offeredHours', mine.estimatedHours);
                if (mine?.title) setValue('offeredTitle', mine.title ?? '');
              },
            })}
          >
            <option value="">Texto libre…</option>
            {myOffers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
          {!selectedMyOffer && (
            <div className="mt-2">
              <Input
                placeholder="Qué le ofreces a cambio"
                {...register('offeredTitle', { required: 'Indica qué ofreces' })}
              />
              {err('offeredTitle') && (
                <p className="mt-1 text-xs text-destructive">{err('offeredTitle')}</p>
              )}
            </div>
          )}
          <div className="mt-2 flex items-center gap-2">
            <Input
              type="number"
              min={0.5}
              step={0.5}
              className="w-24"
              {...register('offeredHours', { required: true, valueAsNumber: true, min: 0.5 })}
            />
            <span className="text-xs text-muted-foreground">horas</span>
          </div>
        </div>
        <ArrowLeftRight className="h-6 w-6 shrink-0 text-emerald-500" aria-hidden />
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-amber-600">
            Tú recibes
          </p>
          <p className="mt-1.5 text-sm font-semibold">{their.title}</p>
          <p className="text-xs text-muted-foreground">
            de {their.ownerDisplayName ?? 'la otra persona'}
            {their.hours ? ` · ~${their.hours} h` : ''}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="modality">Modalidad</Label>
          <select
            id="modality"
            className="rounded-md border bg-background px-3 py-2 text-sm"
            {...register('modality')}
          >
            <option value="">A convenir</option>
            <option value="ONLINE">Online</option>
            <option value="IN_PERSON">Presencial</option>
            <option value="HYBRID">Híbrida</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="dueDate">Fecha objetivo</Label>
          <Input id="dueDate" type="date" {...register('dueDate')} />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="message">Mensaje</Label>
        <textarea
          id="message"
          rows={3}
          className="rounded-md border bg-background px-3 py-2 text-sm"
          placeholder="Preséntate y cuenta por qué te interesa el intercambio…"
          {...register('message')}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="conditions">Condiciones</Label>
        <textarea
          id="conditions"
          rows={2}
          className="rounded-md border bg-background px-3 py-2 text-sm"
          placeholder="Ej: una sesión de prueba antes de comprometernos"
          {...register('conditions')}
        />
      </div>

      {aiError && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {aiError}
        </p>
      )}
      {serverError && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {serverError}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
          disabled={aiBusy}
          onClick={suggestWithAi}
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          {aiBusy ? 'Sugiriendo…' : 'Sugerir propuesta'}
        </Button>
        <Button type="submit" disabled={isSubmitting} className="flex-1">
          {isSubmitting ? 'Enviando…' : 'Enviar propuesta'}
        </Button>
      </div>
    </form>
  );
}
