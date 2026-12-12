'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { client } from '@/lib/amplify/client';
import { appErrorCode } from '@/lib/api/errors';
import { Button } from '@/components/ui/button';

export function ClosePublicationButton({
  kind,
  id,
}: {
  kind: 'offer' | 'need';
  id: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function close() {
    setPending(true);
    setError(null);
    const res =
      kind === 'offer'
        ? await client.mutations.closeOffer({ id })
        : await client.mutations.closeNeed({ id });
    if (res.errors?.length) {
      const code = appErrorCode(res);
      setError(
        code === 'INVALID_STATE_TRANSITION'
          ? 'Esta publicación ya está cerrada.'
          : 'No se pudo cerrar. Intenta nuevamente.',
      );
      setPending(false);
      return;
    }
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button variant="outline" size="sm" onClick={close} disabled={pending}>
        {pending ? 'Cerrando…' : 'Cerrar'}
      </Button>
      {error && (
        <span className="text-xs text-destructive" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
