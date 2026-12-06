'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  Award,
  BookMarked,
  FileCheck2,
  FileSpreadsheet,
  Printer,
  Sparkles,
} from 'lucide-react';
import { CHAPTERS, TOTAL_STAGE_COUNT } from '@/engine/curriculum/metadata';
import { TopHud } from '@/components/game-ui/TopHud';
import { GameButton } from '@/components/game-ui/GameButton';
import { useAuthStore } from '@/stores/useAuthStore';

export default function PrintHubPage() {
  const profile = useAuthStore((s) => s.profile);
  const mistakes = useAuthStore((s) => s.mistakes);
  const progress = useAuthStore((s) => s.progress);

  const mistakeCount = Object.values(mistakes).filter((m) => !m.resolved).length;
  const completedCount = Object.values(progress).filter((p) => p.status === 'completed').length;

  return (
    <div className="cyber-grid-bg min-h-screen pb-16">
      {profile && <TopHud />}

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href={profile ? '/map' : '/'}
              className="mb-1 inline-flex items-center gap-1 text-sm font-bold text-sky-700 dark:text-sky-300"
            >
              <ArrowLeft className="h-4 w-4" /> 돌아가기
            </Link>
            <h1 className="flex items-center gap-2.5 text-2xl md:text-3xl font-black">
              <Printer className="h-7 w-7 text-amber-500 dark:text-amber-300" />
              <span>아카데미 출력실 (A4 인쇄 · PDF 저장)</span>
            </h1>
            <p className="mt-1 text-sm md:text-base font-medium text-[var(--text-sub)]">
              학습 자료를 A4 세로 규격으로 깔끔하게 인쇄하거나 PDF로 저장해 복습하세요. 잉크 절약 흑백 모드를 지원합니다.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* 1. Cheat Sheet & Worksheet */}
          <div className="card-game cyber-clip relative flex flex-col justify-between p-6">
            <div className="pointer-events-none absolute left-0 top-0 h-1 w-20 bg-sky-400" />
            <div>
              <div className="mb-2 text-xs font-black tracking-wide text-sky-700 dark:text-sky-300">
                자료 01 · 요약표 &amp; 워크시트
              </div>
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-sky-400/40 bg-sky-500/10 text-sky-600 dark:text-sky-300">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-black">챕터 치트시트 &amp; 워크시트</h2>
              <p className="mt-2 text-sm font-medium text-[var(--text-sub)]">
                챕터별 핵심 문법 요약표와 빈칸 채우기 연습 문제를 출력합니다. 정답지 분리 인쇄를 지원합니다.
              </p>

              <div className="mt-4 space-y-2">
                {CHAPTERS.map((ch) => (
                  <div
                    key={ch.chapterId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-300/70 dark:border-slate-700 bg-[var(--bg-canvas)] px-3 py-2 text-xs font-bold"
                  >
                    <span>
                      {ch.chapterId === 0 ? 'Prologue' : `Ch.${ch.chapterId}`} ({ch.levelLabel})
                    </span>
                    <div className="flex gap-1.5">
                      <Link
                        href={`/print/cheatsheet?chapter=${ch.chapterId}`}
                        className="cyber-clip-sm bg-sky-600 px-2.5 py-1 font-bold text-white hover:bg-sky-500"
                      >
                        요약표
                      </Link>
                      <Link
                        href={`/print/worksheet?chapter=${ch.chapterId}`}
                        className="cyber-clip-sm bg-amber-300 px-2.5 py-1 font-black text-slate-950 hover:bg-amber-200"
                      >
                        워크시트
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Mistakes & Review Quiz */}
          <div className="card-game cyber-clip relative flex flex-col justify-between p-6">
            <div className="pointer-events-none absolute left-0 top-0 h-1 w-20 bg-rose-500" />
            <div>
              <div className="mb-2 text-xs font-black tracking-wide text-rose-600 dark:text-rose-400">
                자료 02 · 맞춤 복습 퀴즈
              </div>
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-rose-400/40 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <FileCheck2 className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-black">오답 노트 &amp; 복습 퀴즈지</h2>
              <p className="mt-2 text-sm font-medium text-[var(--text-sub)]">
                미션 중 기록된 오답 데이터를 분석해 개인 맞춤형 취약 문법 해설과 확인 시험지를 구성합니다.
              </p>

              <div className="mt-4 rounded-lg border border-dashed border-rose-400/50 bg-rose-500/10 p-4 text-sm font-bold">
                {mistakeCount > 0 ? (
                  <span>
                    미해결 오답 문법 <strong>{mistakeCount}건</strong>을 반영해 맞춤 복습 퀴즈지를
                    생성할 수 있습니다.
                  </span>
                ) : (
                  <span>
                    복습이 필요한 미해결 오답이 없습니다. 대신 <strong>공통 빈출 실수 TOP 5</strong> 복습
                    퀴즈지를 출력할 수 있습니다.
                  </span>
                )}
              </div>
            </div>

            <div className="mt-6">
              <GameButton href="/print/mistakes" variant="rose" className="w-full">
                <Printer className="h-5 w-5" />
                오답 복습 퀴즈지 열기
              </GameButton>
            </div>
          </div>

          {/* 3. Certificate & Full Handbook */}
          <div className="card-game cyber-clip relative flex flex-col justify-between p-6">
            <div className="pointer-events-none absolute left-0 top-0 h-1 w-20 bg-amber-300" />
            <div>
              <div className="mb-2 text-xs font-black tracking-wide text-amber-700 dark:text-amber-300">
                자료 03 · 수료증 &amp; 핸드북
              </div>
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-400/10 text-amber-600 dark:text-amber-300">
                <Award className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-black">공식 수료증 &amp; 전체 핸드북</h2>
              <p className="mt-2 text-sm font-medium text-[var(--text-sub)]">
                공식 A4 수료증(인쇄 시에만 성명 입력)과 Prologue~Ch.6 전 과정이 담긴 종합 핸드북을 일괄 출력합니다.
              </p>

              <div className="mt-4 rounded-lg border border-amber-400/40 bg-amber-400/10 p-4 text-sm font-bold">
                <Sparkles className="mr-1.5 inline h-4 w-4 text-amber-600 dark:text-amber-300" />
                현재 완료 스테이지: <strong>{completedCount} / {TOTAL_STAGE_COUNT}</strong>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <GameButton href="/print/certificate" variant="gold" className="w-full">
                <Award className="h-5 w-5" />
                공식 수료증 출력
              </GameButton>
              <GameButton href="/print/handbook" variant="primary" className="w-full">
                <BookMarked className="h-5 w-5" />
                전체 핸드북 일괄 출력
              </GameButton>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
