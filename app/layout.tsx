import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const font = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font" });

export const metadata: Metadata = {
  title: "En una nota",
  description: "Adiviná la canción con un segundo de música. Cada uno pulsa desde su celular.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffc629", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="es-AR" className={font.variable}><body>{children}</body></html>;
}
