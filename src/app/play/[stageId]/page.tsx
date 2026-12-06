import { ALL_STAGES, getNextStageId, getStageById } from '@/engine/curriculum';
import { renderMarkdownToHtml } from '@/engine/markdown/pipeline';
import { TopHud } from '@/components/game-ui/TopHud';
import { GameButton } from '@/components/game-ui/GameButton';
import { PlayStageClient } from './PlayStageClient';

export function generateStaticParams() {
  return ALL_STAGES.map((s) => ({ stageId: s.stageId }));
}

export default async function PlayStagePage({
  params,
}: {
  params: Promise<{ stageId: string }>;
}) {
  const { stageId } = await params;
  const stage = getStageById(stageId);

  if (!stage) {
    return (
      <div className="min-h-screen">
        <TopHud />
        <main className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="text-2xl font-black">스테이지를 찾을 수 없어요</h1>
          <div className="mt-4">
            <GameButton href="/map" variant="primary">
              연대기 맵으로 돌아가기
            </GameButton>
          </div>
        </main>
      </div>
    );
  }

  const nextStageId = getNextStageId(stageId);
  const nextStageChapterId = nextStageId ? getStageById(nextStageId)?.chapterId : undefined;
  const mission = stage.steps.find((s) => s.type === 'mission');
  const initialTargetHtml =
    mission?.type === 'mission' ? renderMarkdownToHtml(mission.targetPreviewMarkdown) : undefined;

  return (
    <PlayStageClient
      key={stage.stageId}
      stage={stage}
      nextStageId={nextStageId}
      nextStageChapterId={nextStageChapterId}
      initialTargetHtml={initialTargetHtml}
    />
  );
}
