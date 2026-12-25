import type { Metadata, Viewport } from "next";
import { Alegreya, Alegreya_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import { Providers } from "@/components/Providers";
import "./globals.css";

const serif = Alegreya({ subsets: ["latin", "vietnamese"], style: ["normal", "italic"], variable: "--serif" });
const sans = Alegreya_Sans({ subsets: ["latin", "vietnamese"], weight: ["400", "700"], variable: "--sans" });

export const metadata: Metadata = {
  title: "Hidden Treasure",
  description: "Launch a token on Flap and bury its trade tax on a map nobody can read on-chain.",
};
export const viewport: Viewport = { themeColor: "#cfe4ea" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <Providers>
          <Header />
          {children}
        </Providers>
      </body>
    </html>
  );
}
