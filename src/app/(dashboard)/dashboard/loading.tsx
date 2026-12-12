export default function DashboardLoading() {
  return (
    <main className="mx-auto max-w-5xl animate-pulse px-4 py-8" aria-busy="true">
      <div className="h-36 rounded-2xl bg-muted" />
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl border bg-muted/60" />
        ))}
      </div>
      <div className="mt-8 h-10 w-72 rounded-md bg-muted" />
    </main>
  );
}
