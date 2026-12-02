import type { Metadata } from "next";
import { Providers } from "@/context/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "TechSpace Thailand — ร้านค้า Gadget & Tech มินิมอล",
  description:
    "ร้านค้าออนไลน์จำหน่ายคีย์บอร์ด หูฟัง อุปกรณ์ตั้งโต๊ะ และ Gadget คุณภาพสูงสไตล์มินิมอล",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-white font-sans text-zinc-900 antialiased selection:bg-zinc-900 selection:text-white">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
