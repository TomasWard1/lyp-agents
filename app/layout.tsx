import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Fundación LyP × AI",
  description: "Demo en vivo: agentes de IA aplicados a los workflows de la fundación.",
  icons: {
    icon: [{ url: "/favicon.png", type: "image/png" }],
    apple: "/favicon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
