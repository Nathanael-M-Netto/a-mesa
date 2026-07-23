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
  title: "A MESA — puxe uma cadeira",
  description:
    "Um salão 3D para escolher os jogos da firma: Sem Perdão, FDP, La Corte, MiStory e os próximos jogos da casa.",
  applicationName: "A Mesa",
  openGraph: {
    title: "A MESA — puxe uma cadeira",
    description:
      "Entre no salão, escolha uma mesa e jogue com a firma.",
    type: "website",
    locale: "pt_BR",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#080706",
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
