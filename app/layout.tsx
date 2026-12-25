import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/constants";
import { getSiteUrl } from "@/lib/site-url";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} | ${SITE_DESCRIPTION}`,
    template: `%s | ${SITE_NAME}`
  },
  description:
    "欧洲各国政府官方政策中文指南：覆盖欧盟、德国、英国、法国、荷兰等国的签证居留、工作蓝卡、留学、永居入籍与税务医保，每日自动同步翻译。",
  metadataBase: new URL(getSiteUrl())
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth">
      <body className="min-h-screen bg-paper text-ink antialiased">
        <Header />
        <main className="min-h-[70vh]">{children}</main>
        <Footer />
        <MobileTabBar />
      </body>
    </html>
  );
}
