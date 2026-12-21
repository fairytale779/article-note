import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_KR, Nanum_Pen_Script } from "next/font/google";
import "./globals.css";

const plex = IBM_Plex_Sans_KR({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-plex",
});
const pen = Nanum_Pen_Script({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-pen",
});

export const metadata: Metadata = {
  title: "한 줄 서재",
  description: "매일 아티클을 배달받아 짧게 읽고, 나만의 한 줄로 남기는 개인 서재",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // 아이폰 홈 바·노치 영역까지 쓰고 safe-area로 비켜감
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#8197E5" },
    { media: "(prefers-color-scheme: dark)", color: "#13162a" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${plex.variable} ${pen.variable}`}>
      <body>{children}</body>
    </html>
  );
}
