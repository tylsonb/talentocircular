import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-3xl font-bold">TalentoCircular</h1>
      <p className="max-w-md text-muted-foreground">
        Intercambia talento y servicios dentro de tu comunidad.
      </p>
      <div className="flex gap-4">
        <Link
          href="/registro"
          className="rounded-md bg-primary px-4 py-2 text-primary-foreground hover:opacity-90"
        >
          Crear cuenta
        </Link>
        <Link
          href="/iniciar-sesion"
          className="rounded-md border px-4 py-2 hover:bg-accent"
        >
          Iniciar sesión
        </Link>
      </div>
    </main>
  );
}
