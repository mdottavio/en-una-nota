import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import "./globals.css";

const display = Fredoka({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-display" });
const text = Nunito({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-text" });

export const metadata: Metadata = {
  title: "En una nota",
  description: "Adiviná la canción con un segundo de música. Cada uno pulsa desde su celular.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0e1b3a", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="es-AR" className={`${display.variable} ${text.variable}`}><body>{children}</body></html>;
}
