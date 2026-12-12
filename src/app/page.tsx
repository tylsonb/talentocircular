import Link from 'next/link';
import {
  Recycle,
  Megaphone,
  Handshake,
  ArrowRight,
  ArrowLeftRight,
  Palette,
  Laptop,
  GraduationCap,
  Megaphone as MegaphoneIcon,
  Wrench,
  HeartPulse,
  Globe2,
  Sparkles,
  Sprout,
} from 'lucide-react';
import { listCategories, listPublicNeeds, listPublicOffers } from '@/lib/api/public';
import { PublicationCard } from '@/components/marketplace/publication-card';

export const dynamic = 'force-dynamic';

const CATEGORY_ICONS = [Palette, Laptop, GraduationCap, MegaphoneIcon, Wrench, HeartPulse];
const CATEGORY_TINTS = [
  'bg-violet-100 text-violet-600',
  'bg-sky-100 text-sky-600',
  'bg-amber-100 text-amber-600',
  'bg-rose-100 text-rose-600',
  'bg-orange-100 text-orange-600',
  'bg-emerald-100 text-emerald-600',
];

export default async function Home() {
  const [categories, offers, needs] = await Promise.all([
    listCategories().catch(() => []),
    listPublicOffers({ limit: 3 }).catch(() => null),
    listPublicNeeds({ limit: 3 }).catch(() => null),
  ]);

  return (
    <main>
      {/* Hero: degradado esmeralda → teal → cyan con tarjetas decorativas */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-500 to-cyan-500 text-white">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -right-16 h-80 w-80 rounded-full bg-emerald-300/20 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div className="text-center md:text-left">
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
              Comparte lo que sabes.
              <br />
              Recibe lo que necesitas.
            </h1>
            <p className="mx-auto mt-4 max-w-lg text-lg text-emerald-50 md:mx-0">
              Una comunidad donde el talento se intercambia directamente: publica
              tu oferta, declara lo que necesitas y deja que la economía circular
              haga el resto.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
              <Link
                href="/registro"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 font-semibold text-emerald-700 shadow-lg transition-transform hover:-translate-y-0.5"
              >
                Comenzar gratis <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href="/explorar"
                className="rounded-lg border-2 border-white/70 px-6 py-3 font-semibold text-white transition-colors hover:bg-white/10"
              >
                Explorar talentos
              </Link>
            </div>
          </div>

          {/* Visual decorativo: tarjetas de intercambio */}
          <div className="relative hidden h-72 md:block" aria-hidden>
            <div className="absolute left-0 top-0 w-64 rotate-[-6deg] rounded-2xl bg-white/95 p-4 text-left shadow-2xl">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Ofrezco</p>
              <p className="mt-1 font-bold text-slate-800">Diseño de logos</p>
              <p className="mt-1 text-xs text-slate-500">Identidad visual · 3 h</p>
            </div>
            <div className="absolute bottom-0 right-0 w-64 rotate-[5deg] rounded-2xl bg-white/95 p-4 text-left shadow-2xl">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">Necesito</p>
              <p className="mt-1 font-bold text-slate-800">Clases de inglés</p>
              <p className="mt-1 text-xs text-slate-500">Conversacional · 2 h</p>
            </div>
            <div className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-emerald-600 shadow-xl">
              <ArrowLeftRight className="h-7 w-7" />
            </div>
          </div>
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como-funciona" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold">¿Cómo funciona?</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-muted-foreground">
          Tres pasos para convertir tu talento en el servicio que necesitas.
        </p>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Megaphone,
              tint: 'bg-emerald-100 text-emerald-600',
              title: 'Publica lo que ofreces y necesitas',
              text: 'Crea tu perfil, publica tu oferta con modalidad y horas estimadas, y declara lo que buscas a cambio.',
            },
            {
              icon: Recycle,
              tint: 'bg-teal-100 text-teal-600',
              title: 'Encuentra coincidencias',
              text: 'El mercado muestra ofertas y necesidades que se complementan: tu oferta es la necesidad de alguien más.',
            },
            {
              icon: Handshake,
              tint: 'bg-cyan-100 text-cyan-600',
              title: 'Acuerda e intercambia',
              text: 'Propón el intercambio, acuerden horas y detalles, y confirma el servicio recibido.',
            },
          ].map((step) => (
            <div
              key={step.title}
              className="rounded-2xl border bg-card p-6 text-center shadow-sm transition-transform hover:-translate-y-1 hover:shadow-md"
            >
              <span
                className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${step.tint}`}
              >
                <step.icon className="h-7 w-7" aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Categorías */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-center text-2xl font-bold">Explora por categoría</h2>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3">
          {categories.map((cat, i) => {
            const Icon = CATEGORY_ICONS[i % CATEGORY_ICONS.length];
            const tint = CATEGORY_TINTS[i % CATEGORY_TINTS.length];
            return (
              <Link
                key={cat.id}
                href={`/explorar?categoria=${cat.id}`}
                className="flex items-center gap-3 rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tint}`}>
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <span>
                  <span className="block font-medium">{cat.name}</span>
                  {cat.description && (
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {cat.description}
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Impacto social */}
      <section className="bg-secondary/50">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3">
          {[
            {
              icon: Globe2,
              title: 'Inclusión económica',
              text: 'El talento no necesita capital: cualquier persona puede participar ofreciendo lo que sabe hacer.',
            },
            {
              icon: Recycle,
              title: 'Economía circular del talento',
              text: 'Cada habilidad vuelve a circular: nada se desperdicia cuando el conocimiento cambia de manos.',
            },
            {
              icon: Sprout,
              title: 'Impulso a emprendedores',
              text: 'Quienes empiezan consiguen servicios clave sin financiamiento inicial.',
            },
          ].map((v) => (
            <div key={v.title} className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <v.icon className="h-6 w-6" aria-hidden />
              </span>
              <div>
                <h3 className="font-semibold">{v.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{v.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Últimas publicaciones */}
      {Boolean(offers?.items?.length || needs?.items?.length) && (
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-10">
          {offers?.items?.length ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">
                  <Sparkles className="mr-2 inline h-5 w-5 text-primary" aria-hidden />
                  Ofertas recientes
                </h2>
                <Link href="/explorar?tipo=ofertas" className="text-sm text-primary hover:underline">
                  Ver todas →
                </Link>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {offers.items
                  .filter((o): o is NonNullable<typeof o> & { id: string } => o != null && typeof o.id === 'string')
                  .map((o) => (
                    <PublicationCard
                      key={o.id}
                      kind="ofertas"
                      item={{ ...o, id: o.id, hours: o.estimatedHours }}
                    />
                  ))}
              </div>
            </>
          ) : null}
          {needs?.items?.length ? (
            <>
              <div className="mt-10 flex items-center justify-between">
                <h2 className="text-xl font-bold">Necesidades recientes</h2>
                <Link
                  href="/explorar?tipo=necesidades"
                  className="text-sm text-primary hover:underline"
                >
                  Ver todas →
                </Link>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {needs.items
                  .filter((n): n is NonNullable<typeof n> & { id: string } => n != null && typeof n.id === 'string')
                  .map((n) => (
                    <PublicationCard
                      key={n.id}
                      kind="necesidades"
                      item={{ ...n, id: n.id, hours: n.expectedHours }}
                    />
                  ))}
              </div>
            </>
          ) : null}
        </section>
      )}
    </main>
  );
}
