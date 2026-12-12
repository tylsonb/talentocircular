import type { Metadata } from "next";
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
          <SiteHeader />
          {children}
        </AmplifyProvider>
      </body>
    </html>
  );
}
