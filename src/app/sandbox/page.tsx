import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SandboxClient } from './SandboxClient';

export const metadata: Metadata = {
  title: '자유 마크다운 연습장',
};

export default function SandboxPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm font-bold">
          자유 마크다운 연습장 불러오는 중...
        </div>
      }
    >
      <SandboxClient />
    </Suspense>
  );
}
