export default function ExplorarLoading() {
  return (
    <main className="mx-auto max-w-6xl animate-pulse px-4 py-8" aria-busy="true">
      <div className="h-8 w-40 rounded-md bg-muted" />
      <div className="mt-4 h-10 w-64 rounded-lg bg-muted" />
      <div className="mt-4 h-24 rounded-xl border bg-muted/60" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-44 rounded-2xl border bg-muted/60" />
        ))}
      </div>
    </main>
  );
}
