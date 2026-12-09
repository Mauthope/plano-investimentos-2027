import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { ExecutiveBackdrop } from "@/components/ui/executive-backdrop";

export const metadata: Metadata = {
  title: "Plano de Investimentos 2027 | Dashboard Executivo CAPEX",
  description:
    "Painel executivo local para análise por prioridade, consolidação em cascata e gestão do Plano de Investimentos 2027.",
  applicationName: "Investimentos 2027",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a2463",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" style={{ colorScheme: "light" }}>
      <body className="antialiased min-h-screen custom-scrollbar bg-[#EEF3FB] text-[#0B1B3F] selection:bg-[#00D2FF]/25 selection:text-[#061438]">
        <ExecutiveBackdrop />
        <div className="relative z-10 min-h-screen">{children}</div>
      </body>
    </html>
  );
}
