import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "LyP — Taller AI Agents",
  description: "Demo en vivo: agentes de IA aplicados a los workflows de la fundación.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
