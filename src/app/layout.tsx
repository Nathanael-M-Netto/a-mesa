import type { Metadata, Viewport } from "next";
import { Archivo, Archivo_Black } from "next/font/google";
import "./globals.css";

const archivoBlack = Archivo_Black({
  variable: "--font-archivo-black",
  subsets: ["latin"],
  weight: "400",
});

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "900"],
});

export const metadata: Metadata = {
  title: "A MESA — os jogos da firma",
  description:
    "Hub dos jogos da casa: FDP, Sem Perdão, La Corte e MiStory. Sala por código, sem cadastro, direto no navegador.",
  applicationName: "A Mesa",
  openGraph: {
    title: "A MESA — os jogos da firma",
    description:
      "Hub dos jogos da casa: FDP, Sem Perdão, La Corte e MiStory. Sala por código, sem cadastro, direto no navegador.",
    type: "website",
    locale: "pt_BR",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0e0e12",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${archivoBlack.variable} ${archivo.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
