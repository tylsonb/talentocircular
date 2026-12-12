import type { Metadata } from "next";
import Link from "next/link";
import { Recycle } from "lucide-react";
import { Geist, Geist_Mono } from "next/font/google";
import { AmplifyProvider } from "@/components/providers/amplify-provider";
import { SiteHeader } from "@/components/layout/site-header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TalentoCircular",
  description: "Plataforma de intercambio de talento y servicios",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-CL">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AmplifyProvider>
          <div className="flex min-h-screen flex-col">
            <SiteHeader />
            <div className="flex-1">{children}</div>
            <footer className="border-t bg-muted/40">
              <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground md:flex-row">
                <Link href="/" className="flex items-center gap-2 font-bold text-primary">
                  <Recycle className="h-5 w-5" aria-hidden />
                  TalentoCircular
                </Link>
                <nav className="flex flex-wrap justify-center gap-4">
                  <Link href="/explorar" className="hover:text-foreground">
                    Explorar
                  </Link>
                  <Link href="/#como-funciona" className="hover:text-foreground">
                    Cómo funciona
                  </Link>
                  <Link href="/registro" className="hover:text-foreground">
                    Registrarme
                  </Link>
                  <Link href="/iniciar-sesion" className="hover:text-foreground">
                    Iniciar sesión
                  </Link>
                </nav>
                <p>Hecho en Chile con AWS</p>
              </div>
            </footer>
          </div>
        </AmplifyProvider>
      </body>
    </html>
  );
}
