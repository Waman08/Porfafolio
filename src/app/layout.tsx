/* ============================================
 * Root Layout — Analizador de Cartera
 * Configura fuente Inter, metadata SEO, y modo oscuro.
 * ============================================ */
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Analizador de Cartera | Trasfondo Integral de Mercado",
  description:
    "Plataforma de análisis cuantitativo y cualitativo de portafolios. Visualiza tus posiciones en criptomonedas, acciones y ETFs con análisis de IA sobre el trasfondo macroeconómico del mercado.",
  keywords: [
    "portfolio analyzer",
    "fintech",
    "crypto",
    "stocks",
    "ETF",
    "market analysis",
    "AI analysis",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
