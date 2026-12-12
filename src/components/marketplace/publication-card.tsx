import Link from 'next/link';
import { MapPin, Clock } from 'lucide-react';

export interface PublicationCardData {
  id: string;
  title?: string | null;
  description?: string | null;
  modality?: string | null;
  city?: string | null;
  commune?: string | null;
  categoryName?: string | null;
  skillName?: string | null;
  ownerDisplayName?: string | null;
  hours?: number | null;
}

const MODALITY_LABEL: Record<string, string> = {
  ONLINE: 'Online',
  IN_PERSON: 'Presencial',
  HYBRID: 'Híbrida',
};

const TYPE_STYLE = {
  ofertas: {
    badge: 'bg-emerald-100 text-emerald-700',
    label: 'Oferta',
    bar: 'from-emerald-500 to-teal-500',
  },
  necesidades: {
    badge: 'bg-amber-100 text-amber-700',
    label: 'Necesidad',
    bar: 'from-amber-400 to-orange-400',
  },
} as const;

function initials(name: string | null | undefined): string {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

export function PublicationCard({
  item,
  kind,
}: {
  item: PublicationCardData;
  kind: 'ofertas' | 'necesidades';
}) {
  const style = TYPE_STYLE[kind];
  const place = [item.commune, item.city].filter(Boolean).join(', ');
  return (
    <Link
      href={`/explorar/${kind}/${item.id}`}
      className="group relative block overflow-hidden rounded-2xl border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className={`h-1.5 w-full bg-gradient-to-r ${style.bar}`} aria-hidden />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug">{item.title ?? 'Sin título'}</h3>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${style.badge}`}>
            {style.label}
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          {item.categoryName && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
              {item.categoryName}
            </span>
          )}
          {item.skillName && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
              {item.skillName}
            </span>
          )}
          {item.modality && (
            <span className="rounded-full border px-2 py-0.5 text-muted-foreground">
              {MODALITY_LABEL[item.modality] ?? item.modality}
            </span>
          )}
        </div>
        {item.description && (
          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
            {item.description}
          </p>
        )}
        <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
          <span className="flex min-w-0 items-center gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${style.badge}`}
              aria-hidden
            >
              {initials(item.ownerDisplayName)}
            </span>
            <span className="truncate">{item.ownerDisplayName ?? 'Miembro'}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            {place && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden />
                {place}
              </span>
            )}
            {item.hours != null && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden />
                {item.hours} h
              </span>
            )}
          </span>
        </div>
      </div>
    </Link>
  );
}

