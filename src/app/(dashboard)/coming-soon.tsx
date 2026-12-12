// Marcador de posición compartido para las rutas del bloque 2
// (coincidencias, propuestas, intercambios, notificaciones).
export function ComingSoon({ title }: { title: string }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-3 text-muted-foreground">
        Esta sección llega en la próxima entrega (próximamente).
      </p>
    </main>
  );
}
