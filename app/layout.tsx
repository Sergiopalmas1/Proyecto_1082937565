import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui";

export const dynamic = 'force-dynamic';

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SIG Bovino — Gestión de Ganado",
  description: "Sistema de inventario y gestión bovina para fincas empresariales",
  authors: [{ name: "Sergio Palma", url: "https://vercel.com" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`h-full antialiased ${geistSans.variable} ${geistMono.variable}`}
      data-scroll-behavior="smooth"
    >
      <body className="min-h-full bg-[var(--bg-base)] text-[var(--ink-primary)]">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
