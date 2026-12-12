import pkg from '../../../package.json';

// Página de humo (TC-002.7): SSR dinámico sin datos sensibles.
export const dynamic = 'force-dynamic';

export default function EstadoPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-2xl font-bold">TalentoCircular — estado</h1>
      <dl className="space-y-2 text-sm">
        <div className="flex gap-2">
          <dt className="font-semibold">Versión:</dt>
          <dd>{pkg.version}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-semibold">Next.js:</dt>
          <dd>{pkg.dependencies.next}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-semibold">Hora del servidor (UTC):</dt>
          <dd>{new Date().toISOString()}</dd>
        </div>
      </dl>
    </main>
  );
}
