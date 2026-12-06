import { Suspense } from 'react';
import { TOTAL_STAGE_COUNT } from '@/engine/curriculum/metadata';
import { RUNE_CODEX } from '@/engine/curriculum/runes';
import { renderMarkdownToHtml } from '@/engine/markdown/pipeline';
import { GameButton } from '@/components/game-ui/GameButton';
import { PrintClient, type PrintType } from './PrintClient';

const VALID_TYPES: PrintType[] = ['cheatsheet', 'worksheet', 'mistakes', 'certificate', 'handbook'];

export function generateStaticParams() {
  return VALID_TYPES.map((type) => ({ type }));
}

export default async function PrintTypePage({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  const { type } = await params;

  if (!VALID_TYPES.includes(type as PrintType)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1020] p-6 text-center text-white">
        <div className="card-game cyber-clip max-w-md space-y-4 p-8">
          <h1 className="text-2xl font-black">잘못된 출력 문서 유형입니다</h1>
          <p className="text-sm text-slate-300">
            지원되는 출력물(치트시트, 워크시트, 오답 퀴즈, 수료증, 핸드북)을 선택해 주세요.
          </p>
          <GameButton href="/print" variant="gold">
            출력실로 돌아가기
          </GameButton>
        </div>
      </div>
    );
  }

  const typed = type as PrintType;
  const runeHtmlMap: Record<string, string> =
    typed === 'cheatsheet' || typed === 'handbook'
      ? Object.fromEntries(
          RUNE_CODEX.map((rune) => [rune.id, renderMarkdownToHtml(rune.exampleMarkdown)])
        )
      : {};

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center font-bold">
          인쇄 문서 준비 중...
        </div>
      }
    >
      <PrintClient
        type={typed}
        runeHtmlMap={runeHtmlMap}
        totalStageCount={TOTAL_STAGE_COUNT}
      />
    </Suspense>
  );
}
