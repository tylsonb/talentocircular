export default function DetailLoading() {
  return (
    <main className="mx-auto max-w-3xl animate-pulse px-4 py-8" aria-busy="true">
      <div className="h-4 w-32 rounded bg-muted" />
      <div className="mt-4 rounded-xl border bg-card p-6">
        <div className="h-6 w-40 rounded bg-muted" />
        <div className="mt-3 h-8 w-3/4 rounded bg-muted" />
        <div className="mt-4 space-y-2">
          <div className="h-4 w-full rounded bg-muted" />
          <div className="h-4 w-5/6 rounded bg-muted" />
          <div className="h-4 w-2/3 rounded bg-muted" />
        </div>
        <div className="mt-6 h-10 w-48 rounded-md bg-muted" />
      </div>
    </main>
  );
}
