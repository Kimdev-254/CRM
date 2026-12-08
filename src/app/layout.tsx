import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { WakiliStoreProvider } from "@/context/WakiliStoreContext";
import { ToastProvider } from "@/components/ToastProvider";
import { AppShell } from "@/components/AppShell";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  weight: ["500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "WakiliGO CRM — Kenyan Legal Practice & Client Management",
  description:
    "Modern editorial legal CRM for Kenyan advocates: AI Pleading-to-Matter intake, LSK-compliant Dual Ledger, Court Diary with 3-day Bring-Up engine, and one-click WhatsApp client updates.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${playfair.variable} ${jakarta.variable}`}>
      <body className="font-sans bg-parchment text-ink min-h-screen">
        <ToastProvider>
          <WakiliStoreProvider>
            <AppShell>{children}</AppShell>
          </WakiliStoreProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
