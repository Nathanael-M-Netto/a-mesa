import type { Metadata, Viewport } from "next";
import { Archivo, Archivo_Black } from "next/font/google";
import "./globals.css";

const archivoBlack = Archivo_Black({
  variable: "--font-display",
  subsets: ["latin"],
  weight: "400",
});

const archivo = Archivo({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "900"],
});

export const metadata: Metadata = {
  title: "CASSINO — Poker & Blackjack",
  description:
    "O cassino d'A Mesa: fichas fictícias, Blackjack e Poker para jogar com a firma.",
  applicationName: "Cassino",
  openGraph: {
    title: "CASSINO — Poker & Blackjack",
    description: "Fichas da sessão. Nenhum dinheiro real. Só a mesa.",
    type: "website",
    locale: "pt_BR",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#071611",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} ${archivoBlack.variable}`}>
      <body>{children}</body>
    </html>
  );
}
