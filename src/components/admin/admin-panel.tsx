'use client';

import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  FileText,
  Handshake,
  Search,
  TrendingUp,
  Users,
  Megaphone,
} from 'lucide-react';
import { client } from '@/lib/amplify/client';

type Metrics = {
  totalUsers: number | null;
  profilesCompleted: number | null;
  activeOffers: number | null;
  activeNeeds: number | null;
  totalProposals: number | null;
  acceptedProposals: number | null;
  completedAgreements: number | null;
  inProgressAgreements: number | null;
  hoursExchanged: number | null;
  topCategories: ({ categoryId: string | null; name: string | null; count: number | null } | null)[] | null;
};

type AdminUser = {
  id: string;
  displayName: string | null;
  city: string | null;
  status: string | null;
  profileCompleted: boolean | null;
  completedExchanges: number | null;
  createdAt: string | null;
};

type AdminPub = {
  id: string;
  kind: string | null;
  title: string | null;
  categoryName: string | null;
  ownerDisplayName: string | null;
  status: string | null;
  createdAt: string | null;
};

type AdminAgr = {
  id: string;
  participantADisplayName: string | null;
  participantBDisplayName: string | null;
  status: string | null;
  offeredTitle: string | null;
  requestedTitle: string | null;
  acceptedAt: string | null;
  completedAt: string | null;
};

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-700',
  SUSPENDED: 'bg-red-100 text-red-700',
  PENDING: 'bg-amber-100 text-amber-700',
  ACCEPTED: 'bg-sky-100 text-sky-700',
  IN_PROGRESS: 'bg-indigo-100 text-indigo-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
  REJECTED: 'bg-slate-100 text-slate-600',
  CLOSED: 'bg-slate-100 text-slate-600',
  PAUSED: 'bg-amber-100 text-amber-700',
};
const STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Activa',
  SUSPENDED: 'Suspendida',
  PENDING: 'Pendiente',
  ACCEPTED: 'Aceptado',
  IN_PROGRESS: 'En curso',
  COMPLETED: 'Completado',
  CANCELLED: 'Cancelado',
  REJECTED: 'Rechazada',
  CLOSED: 'Cerrada',
  PAUSED: 'Pausada',
  DRAFT: 'Borrador',
  MODERATED: 'Moderada',
};

const badge = (s: string | null) => (
  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[s ?? ''] ?? 'bg-slate-100 text-slate-600'}`}>
    {STATUS_LABEL[s ?? ''] ?? s ?? '—'}
  </span>
);

const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const TABS = [
  { id: 'users', label: 'Usuarios' },
  { id: 'offers', label: 'Ofertas' },
  { id: 'needs', label: 'Necesidades' },
  { id: 'agreements', label: 'Intercambios' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function AdminPanel() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [tab, setTab] = useState<TabId>('users');
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [pubs, setPubs] = useState<AdminPub[] | null>(null);
  const [agrs, setAgrs] = useState<AdminAgr[] | null>(null);

  useEffect(() => {
    client.queries
      .getAdminMetrics()
      .then((res) => setMetrics(res.data as Metrics | null))
      .catch(() => setMetrics(null));
  }, []);

  useEffect(() => {
    setUsers(null);
    setPubs(null);
    setAgrs(null);
    if (tab === 'users') {
      client.queries
        .listUsersForAdmin({ limit: 50 })
        .then((res) => setUsers(((res.data?.items ?? []) as (AdminUser | null)[]).filter(Boolean) as AdminUser[]))
        .catch(() => setUsers([]));
    } else if (tab === 'agreements') {
      client.queries
        .listAgreementsForAdmin({ limit: 50 })
        .then((res) => setAgrs(((res.data?.items ?? []) as (AdminAgr | null)[]).filter(Boolean) as AdminAgr[]))
        .catch(() => setAgrs([]));
    } else {
      client.queries
        .listPublicationsForAdmin({ kind: tab === 'offers' ? 'OFFER' : 'NEED', limit: 50 })
        .then((res) => setPubs(((res.data?.items ?? []) as (AdminPub | null)[]).filter(Boolean) as AdminPub[]))
        .catch(() => setPubs([]));
    }
  }, [tab]);

  const cards = [
    { icon: Users, label: 'Usuarios', value: metrics?.totalUsers, accent: 'text-emerald-600 bg-emerald-50' },
    { icon: Megaphone, label: 'Ofertas activas', value: metrics?.activeOffers, accent: 'text-teal-600 bg-teal-50' },
    { icon: Search, label: 'Necesidades activas', value: metrics?.activeNeeds, accent: 'text-amber-600 bg-amber-50' },
    { icon: Handshake, label: 'Intercambios completados', value: metrics?.completedAgreements, accent: 'text-emerald-600 bg-emerald-50' },
    { icon: Clock, label: 'Horas intercambiadas', value: metrics?.hoursExchanged, accent: 'text-cyan-600 bg-cyan-50' },
    { icon: FileText, label: 'Propuestas', value: metrics?.totalProposals, accent: 'text-indigo-600 bg-indigo-50' },
  ];

  const maxCat = Math.max(
    1,
    ...((metrics?.topCategories ?? []).filter(Boolean) as { count: number | null }[]).map((c) => c.count ?? 0),
  );

  const rowsLoading =
    (tab === 'users' && users === null) ||
    (tab === 'agreements' && agrs === null) ||
    ((tab === 'offers' || tab === 'needs') && pubs === null);

  return (
    <div className="space-y-8">
      {/* Impacto */}
      <section>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <TrendingUp className="h-5 w-5 text-emerald-600" aria-hidden />
          Impacto de la comunidad
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {cards.map(({ icon: Icon, label, value, accent }) => (
            <div key={label} className="rounded-2xl border bg-card p-4 shadow-sm">
              <span className={`inline-flex rounded-full p-2 ${accent}`}>
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <p className="mt-2 text-2xl font-bold">
                {metrics === null ? '…' : (value ?? 0)}
              </p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>

        {metrics?.topCategories && metrics.topCategories.length > 0 && (
          <div className="mt-6 rounded-2xl border bg-card p-5 shadow-sm">
            <h3 className="text-sm font-semibold">Categorías con más actividad</h3>
            <div className="mt-3 space-y-2">
              {(metrics.topCategories.filter(Boolean) as { categoryId: string | null; name: string | null; count: number | null }[]).map((c) => (
                <div key={c.categoryId ?? c.name} className="flex items-center gap-3">
                  <span className="w-48 truncate text-sm">{c.name}</span>
                  <div className="h-3 flex-1 rounded-full bg-muted">
                    <div
                      className="h-3 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                      style={{ width: `${Math.max(4, ((c.count ?? 0) / maxCat) * 100)}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-sm font-medium">{c.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Tablas */}
      <section>
        <div className="flex gap-1 rounded-xl bg-muted p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                tab === t.id ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border bg-card shadow-sm">
          {rowsLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-9 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : tab === 'users' ? (
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Nombre</th>
                  <th className="px-4 py-2.5 font-medium">Ciudad</th>
                  <th className="px-4 py-2.5 font-medium">Estado</th>
                  <th className="px-4 py-2.5 font-medium">Perfil</th>
                  <th className="px-4 py-2.5 font-medium">Intercambios</th>
                  <th className="px-4 py-2.5 font-medium">Registro</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(users ?? []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5 font-medium">{u.displayName ?? '—'}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{u.city ?? '—'}</td>
                    <td className="px-4 py-2.5">{badge(u.status)}</td>
                    <td className="px-4 py-2.5">
                      {u.profileCompleted ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Completo
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Incompleto</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">{u.completedExchanges ?? 0}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{fmtDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : tab === 'agreements' ? (
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Participantes</th>
                  <th className="px-4 py-2.5 font-medium">Intercambio</th>
                  <th className="px-4 py-2.5 font-medium">Estado</th>
                  <th className="px-4 py-2.5 font-medium">Aceptado</th>
                  <th className="px-4 py-2.5 font-medium">Completado</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(agrs ?? []).map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        {a.participantADisplayName ?? '—'}
                        <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-500" aria-hidden />
                        {a.participantBDisplayName ?? '—'}
                      </span>
                    </td>
                    <td className="max-w-56 truncate px-4 py-2.5 text-muted-foreground">
                      {a.offeredTitle ?? '—'} ↔ {a.requestedTitle ?? '—'}
                    </td>
                    <td className="px-4 py-2.5">{badge(a.status)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{fmtDate(a.acceptedAt)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{fmtDate(a.completedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Título</th>
                  <th className="px-4 py-2.5 font-medium">Categoría</th>
                  <th className="px-4 py-2.5 font-medium">Dueño/a</th>
                  <th className="px-4 py-2.5 font-medium">Estado</th>
                  <th className="px-4 py-2.5 font-medium">Publicada</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(pubs ?? []).map((p) => (
                  <tr key={p.id}>
                    <td className="max-w-64 truncate px-4 py-2.5 font-medium">{p.title ?? '—'}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{p.categoryName ?? '—'}</td>
                    <td className="px-4 py-2.5">{p.ownerDisplayName ?? '—'}</td>
                    <td className="px-4 py-2.5">{badge(p.status)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{fmtDate(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!rowsLoading &&
            ((tab === 'users' && !(users ?? []).length) ||
              (tab === 'agreements' && !(agrs ?? []).length) ||
              ((tab === 'offers' || tab === 'needs') && !(pubs ?? []).length)) && (
              <p className="p-6 text-center text-sm text-muted-foreground">Sin datos todavía.</p>
            )}
        </div>
      </section>
    </div>
  );
}
