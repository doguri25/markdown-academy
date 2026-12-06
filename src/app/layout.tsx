import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppShell } from '@/components/game-ui/AppShell';
import { assetPath } from '@/lib/assetPath';

export const metadata: Metadata = {
  title: '스크립트 길드 — 마크다운 연대기',
  description:
    '비주얼노벨 스토리와 실전 미션으로 마크다운 기초부터 GFM·실무 문서 설계까지 익히고 A4 학습지로 출력하는 학습 아카데미',
  manifest: assetPath('/manifest.json'),
};

export const viewport: Viewport = {
  themeColor: '#4F46E5',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="dark" suppressHydrationWarning>
      <body className="min-h-screen antialiased selection:bg-indigo-500 selection:text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
