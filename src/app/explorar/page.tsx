import Link from 'next/link';
import { listCategories, listPublicNeeds, listPublicOffers } from '@/lib/api/public';
import { PublicationCard } from '@/components/marketplace/publication-card';

export const dynamic = 'force-dynamic';

type Params = {
  tipo?: string;
  categoria?: string;
  ciudad?: string;
  modalidad?: string;
  q?: string;
};

export default async function ExplorarPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const sp = await searchParams;
  const tipo = sp.tipo === 'necesidades' ? 'necesidades' : 'ofertas';
  const modality: 'ONLINE' | 'IN_PERSON' | 'HYBRID' | undefined =
    sp.modalidad === 'ONLINE' ||
    sp.modalidad === 'IN_PERSON' ||
    sp.modalidad === 'HYBRID'
      ? sp.modalidad
      : undefined;
  const filters = {
    categoryId: sp.categoria || undefined,
    city: sp.ciudad || undefined,
    modality,
    keyword: sp.q || undefined,
    limit: 24,
  };

  const [categories, offers, needs] = await Promise.all([
    listCategories().catch(() => []),
    tipo === 'ofertas' ? listPublicOffers(filters).catch(() => null) : null,
    tipo === 'necesidades' ? listPublicNeeds(filters).catch(() => null) : null,
  ]);
  const items = ((offers ?? needs)?.items ?? []).filter(
    (i): i is NonNullable<typeof i> & { id: string } =>
      i != null && typeof i.id === 'string',
  );
  const error = (offers ?? needs) === null;

  const qs = (over: Partial<Params>) => {
    const p = new URLSearchParams();
    const merged = { ...sp, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/explorar?${p.toString()}`;
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold">Explorar</h1>

      {/* Tabs */}
      <div className="mt-4 inline-flex rounded-lg border bg-muted p-1">
        {(['ofertas', 'necesidades'] as const).map((t) => (
          <Link
            key={t}
            href={qs({ tipo: t })}
            className={`rounded-md px-4 py-1.5 text-sm font-medium capitalize ${
              tipo === t
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t}
          </Link>
        ))}
      </div>

      {/* Filtros (GET → URL compartible) */}
      <form
        method="get"
        action="/explorar"
        className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4"
      >
        <input type="hidden" name="tipo" value={tipo} />
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Categoría</span>
          <select
            name="categoria"
            defaultValue={sp.categoria ?? ''}
            className="rounded-md border bg-background px-2 py-1.5"
          >
            <option value="">Todas</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Ciudad</span>
          <input
            name="ciudad"
            defaultValue={sp.ciudad ?? ''}
            placeholder="Ej: Santiago"
            className="rounded-md border bg-background px-2 py-1.5"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Modalidad</span>
          <select
            name="modalidad"
            defaultValue={sp.modalidad ?? ''}
            className="rounded-md border bg-background px-2 py-1.5"
          >
            <option value="">Todas</option>
            <option value="ONLINE">Online</option>
            <option value="IN_PERSON">Presencial</option>
            <option value="HYBRID">Híbrida</option>
          </select>
        </label>
        <label className="flex flex-1 min-w-40 flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Palabra clave</span>
          <input
            name="q"
            defaultValue={sp.q ?? ''}
            placeholder="Buscar…"
            className="rounded-md border bg-background px-2 py-1.5"
          />
        </label>
        <button
          type="submit"
          className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Filtrar
        </button>
      </form>

      {/* Resultados */}
      {error && (
        <p className="mt-8 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm" role="alert">
          No pudimos cargar los resultados. Intenta nuevamente.
        </p>
      )}
      {!error && items.length === 0 && (
        <p className="mt-8 rounded-md border bg-muted p-8 text-center text-muted-foreground">
          No hay {tipo} que coincidan con tu búsqueda todavía.{' '}
          <Link href="/registro" className="text-primary hover:underline">
            ¡Sé la primera persona en publicar!
          </Link>
        </p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <PublicationCard
            key={item.id}
            kind={tipo}
            item={{
              ...item,
              hours:
                tipo === 'ofertas'
                  ? (item as { estimatedHours?: number }).estimatedHours
                  : (item as { expectedHours?: number }).expectedHours,
            }}
          />
        ))}
      </div>
    </main>
  );
}
