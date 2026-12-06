'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Award, BookOpen, CheckSquare, Palette, Printer, Square } from 'lucide-react';
import {
  CHAPTER_STUDY_SHEETS,
  DEFAULT_COMMON_MISTAKE_TAGS,
  MISTAKE_QUIZ_BANK,
} from '@/engine/curriculum/worksheets';
import { RUNE_CODEX } from '@/engine/curriculum/runes';
import { renderInlineMarkdownText } from '@/lib/formatInlineMarkdown';
import { RANK_INFO } from '@/lib/types/learner';
import { useAuthStore } from '@/stores/useAuthStore';
import { GameButton } from '@/components/game-ui/GameButton';
import { GuildCrest } from '@/components/game-ui/GuildCrest';

export type PrintType = 'cheatsheet' | 'worksheet' | 'mistakes' | 'certificate' | 'handbook';

function formatChapterLabel(chapterId: number): string {
  return chapterId === 0 ? 'PROLOGUE' : `CH.${String(chapterId).padStart(2, '0')}`;
}

export function PrintClient({
  type,
  runeHtmlMap,
  totalStageCount,
}: {
  type: PrintType;
  runeHtmlMap: Record<string, string>;
  totalStageCount: number;
}) {
  const searchParams = useSearchParams();
  const rawChapter = searchParams.get('chapter');
  const chapterParam = rawChapter !== null ? Number(rawChapter) : 1;
  const selectedChapter =
    CHAPTER_STUDY_SHEETS.find((c) => c.chapterId === chapterParam) ?? CHAPTER_STUDY_SHEETS[0]!;

  const profile = useAuthStore((s) => s.profile);
  const progress = useAuthStore((s) => s.progress);
  const mistakes = useAuthStore((s) => s.mistakes);

  const [grayscale, setGrayscale] = useState(false);
  const [includeAnswers, setIncludeAnswers] = useState(true);
  const [certName, setCertName] = useState('');
  const [issueDate, setIssueDate] = useState('');

  useEffect(() => {
    setIssueDate(new Date().toLocaleDateString('ko-KR'));
  }, []);

  const completedCount = useMemo(
    () => Object.values(progress).filter((p) => p.status === 'completed').length,
    [progress]
  );

  const fallbackItems = useMemo(() => {
    const activeRecords = Object.values(mistakes)
      .filter((m) => !m.resolved)
      .sort((a, b) => b.errorCount - a.errorCount);
    const mistakeTags =
      activeRecords.length > 0
        ? activeRecords.map((m) => m.syntaxTag)
        : DEFAULT_COMMON_MISTAKE_TAGS;

    const mapped = mistakeTags
      .map((tag) => ({
        tag,
        template: MISTAKE_QUIZ_BANK[tag],
        record: mistakes[tag],
      }))
      .filter((item) => Boolean(item.template));

    if (mapped.length > 0) return mapped;
    return DEFAULT_COMMON_MISTAKE_TAGS.map((tag) => ({
      tag,
      template: MISTAKE_QUIZ_BANK[tag],
      record: undefined,
    }));
  }, [mistakes]);

  const chapterRunes = useMemo(
    () => RUNE_CODEX.filter((r) => r.chapterId === selectedChapter.chapterId),
    [selectedChapter.chapterId]
  );

  return (
    <div className="min-h-screen bg-slate-800 pb-16 print:min-h-0 print:bg-white print:pb-0">
      {/* Screen-only Top Control Bar */}
      <div className="no-print sticky top-0 z-40 border-b border-amber-400/25 bg-[#0B1020]/96 px-4 py-3 text-slate-100 shadow-xl">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/print"
              className="cyber-clip-sm inline-flex items-center gap-1 border border-slate-600 bg-[#121A30] px-3 py-1.5 text-sm font-bold text-slate-100 hover:border-amber-300"
            >
              <ArrowLeft className="h-4 w-4 text-sky-300" />
              출력실
            </Link>
            <span className="font-mono text-xs font-black tracking-wider text-amber-300 md:text-sm">
              A4 미리보기 · {type.toUpperCase()}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(type === 'worksheet' || type === 'mistakes') && (
              <button
                type="button"
                onClick={() => setIncludeAnswers((v) => !v)}
                className="cyber-clip-sm inline-flex min-h-[40px] items-center gap-1.5 border border-slate-600 bg-[#121A30] px-3 py-1.5 text-xs font-bold text-slate-100 md:text-sm"
              >
                {includeAnswers ? (
                  <CheckSquare className="h-4 w-4 text-sky-300" />
                ) : (
                  <Square className="h-4 w-4 text-slate-400" />
                )}
                정답지 함께 인쇄
              </button>
            )}

            <button
              type="button"
              onClick={() => setGrayscale((v) => !v)}
              className={`cyber-clip-sm inline-flex min-h-[40px] items-center gap-1.5 border px-3 py-1.5 text-xs font-bold md:text-sm ${
                grayscale
                  ? 'border-white bg-white text-slate-950'
                  : 'border-slate-600 bg-[#121A30] text-slate-100'
              }`}
            >
              <Palette className="h-4 w-4" />
              {grayscale ? '흑백(잉크절약) 켜짐' : '컬러 테마'}
            </button>

            <GameButton variant="gold" size="md" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              인쇄 / PDF 저장
            </GameButton>
          </div>
        </div>

        {type === 'certificate' && (
          <div className="mx-auto mt-3 flex max-w-5xl flex-wrap items-center gap-3 rounded-lg border border-amber-300/40 bg-[#121A30] px-4 py-2.5 text-xs font-bold text-slate-100 md:text-sm">
            <Award className="h-4 w-4 text-amber-300" />
            <span>수료증에 인쇄할 성명 (서버에 저장되지 않습니다):</span>
            <input
              type="text"
              value={certName}
              onChange={(e) => setCertName(e.target.value)}
              placeholder={profile?.nickname || '성명을 입력하세요 (예: 홍길동)'}
              className="rounded border border-sky-400/50 bg-[#0B1020] px-3 py-1 text-sm font-bold text-white placeholder:text-slate-400 focus:border-amber-300 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* A4 Editorial Sheet */}
      <div
        className={`print-a4-sheet mx-auto mt-6 max-w-[210mm] bg-white p-[14mm] text-[#0F172A] shadow-2xl print:mt-0 print:max-w-none print:p-0 print:shadow-none ${
          grayscale ? 'print-grayscale' : ''
        }`}
      >
        {/* 1. CHEATSHEET */}
        {type === 'cheatsheet' && (
          <div className="space-y-5">
            <header className="print-ink-light relative overflow-hidden border-l-8 border-amber-400 bg-[#0B1020] px-6 py-5 text-white">
              <div className="absolute right-4 top-1 select-none font-mono text-6xl font-black text-white/10">
                {selectedChapter.chapterId === 0
                  ? 'PRO'
                  : String(selectedChapter.chapterId).padStart(2, '0')}
              </div>
              <div className="font-mono text-[11px] font-black tracking-[0.18em] text-sky-300">
                SCRIPT GUILD · {formatChapterLabel(selectedChapter.chapterId)} 요약 치트시트
              </div>
              <h1 className="mt-1 text-2xl font-black tracking-tight text-white">
                {selectedChapter.title}
              </h1>
            </header>

            <div className="grid grid-cols-1 gap-2.5">
              {selectedChapter.summaryPoints.map((pt, idx) => (
                <div
                  key={idx}
                  className="print-block relative border border-slate-300 border-l-4 border-l-sky-600 bg-slate-50/70 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="print-badge-light bg-[#0B1020] px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-base font-black text-[#0F172A]">{pt.label}</span>
                    </div>
                    <code className="bg-[#0B1020] px-2.5 py-0.5 font-mono text-xs font-bold text-sky-300">
                      {pt.syntax}
                    </code>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-700">
                    {renderInlineMarkdownText(pt.description)}
                  </p>
                </div>
              ))}
            </div>

            <section className="space-y-3 pt-2">
              <div className="flex items-center justify-between border-b-2 border-[#0F172A] pb-1.5">
                <h2 className="text-base font-black text-[#0F172A]">실전 코드 및 렌더링 비교</h2>
                <span className="font-mono text-[10px] font-bold text-slate-500">
                  COMMONMARK + GFM STANDARD
                </span>
              </div>
              {chapterRunes.map((rune) => (
                <div
                  key={rune.id}
                  className="print-block grid grid-cols-2 gap-3 border border-slate-300 p-3"
                >
                  <div className="min-w-0 overflow-hidden">
                    <div className="mb-1 text-xs font-black text-sky-700">
                      입력 코드 · {rune.title}
                    </div>
                    <pre className="whitespace-pre-wrap break-words bg-[#0B1020] p-2.5 font-mono text-xs text-slate-100">
                      {rune.exampleMarkdown}
                    </pre>
                  </div>
                  <div className="min-w-0 overflow-hidden">
                    <div className="mb-1 text-xs font-black text-teal-700">출력 결과</div>
                    <div
                      className="md-prose text-xs text-slate-900"
                      dangerouslySetInnerHTML={{
                        __html: runeHtmlMap[rune.id] ?? '',
                      }}
                    />
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* 2. WORKSHEET */}
        {type === 'worksheet' && (
          <div className="space-y-5">
            <header className="print-ink-light relative flex flex-wrap items-end justify-between gap-2 border-l-8 border-sky-400 bg-[#0B1020] px-6 py-5 text-white">
              <div>
                <div className="font-mono text-[11px] font-black tracking-[0.18em] text-amber-300">
                  SCRIPT GUILD · {formatChapterLabel(selectedChapter.chapterId)} 연습 워크시트
                </div>
                <h1 className="mt-1 text-2xl font-black">{selectedChapter.title}</h1>
              </div>
              <div className="text-xs font-bold text-slate-300">
                성명: ____________ · 날짜: ____.__.__
              </div>
            </header>

            <div className="space-y-4">
              {selectedChapter.worksheetQuestions.map((q, i) => (
                <div
                  key={q.id}
                  className="print-block border border-slate-300 border-t-4 border-t-[#0B1020] p-4"
                >
                  <div className="flex items-center gap-2 text-sm font-black text-[#0F172A]">
                    <span className="print-badge-light bg-[#0B1020] px-2 py-0.5 text-xs text-amber-300">
                      연습 {String(i + 1).padStart(2, '0')}
                    </span>
                    <span>{renderInlineMarkdownText(q.prompt)}</span>
                  </div>
                  <pre className="mt-2.5 whitespace-pre-wrap break-words border border-dashed border-sky-600 bg-slate-50 p-3 font-mono text-sm font-bold text-slate-900">
                    {q.codeTemplate}
                  </pre>
                  <div className="mt-3 flex items-end gap-2 text-xs font-bold text-slate-500">
                    <span className="shrink-0">직접 작성하기:</span>
                    <span className="flex-1 border-b border-slate-400 pb-0.5" />
                  </div>
                </div>
              ))}
            </div>

            {includeAnswers && (
              <div className="print-page-break space-y-4 pt-4">
                <header className="print-ink-light border-l-8 border-sky-400 bg-[#0B1020] px-5 py-3 text-white">
                  <div className="font-mono text-[10px] font-black tracking-widest text-sky-300">
                    정답 및 해설
                  </div>
                  <h2 className="text-lg font-black">{selectedChapter.title} — 정답지</h2>
                </header>
                {selectedChapter.worksheetQuestions.map((q, i) => (
                  <div
                    key={q.id}
                    className="print-block border border-slate-300 border-l-4 border-l-teal-600 bg-teal-50/35 p-3"
                  >
                    <div className="text-sm font-black">
                      연습 {String(i + 1).padStart(2, '0')} 정답:{' '}
                      <code className="bg-[#0B1020] px-2 py-0.5 font-mono text-xs text-amber-300">
                        {q.answer}
                      </code>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      {renderInlineMarkdownText(q.explanation)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. MISTAKES REVIEW QUIZ */}
        {type === 'mistakes' && (
          <div className="space-y-5">
            <header className="print-ink-light border-l-8 border-rose-500 bg-[#0B1020] px-6 py-5 text-white">
              <div className="font-mono text-[11px] font-black tracking-[0.18em] text-rose-300">
                SCRIPT GUILD · 오답 분석 및 복습 퀴즈
              </div>
              <h1 className="mt-1 text-2xl font-black">
                {profile?.nickname || '기록관'} 맞춤형 오답 복습 퀴즈지
              </h1>
            </header>

            <div className="space-y-4">
              {fallbackItems.map(({ tag, template, record }, idx) => {
                if (!template) return null;
                return (
                  <div
                    key={tag}
                    className="print-block border border-slate-300 border-l-4 border-l-rose-600 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-black text-[#0F172A]">
                        <span className="print-badge-light mr-2 bg-rose-600 px-1.5 py-0.5 font-mono text-xs text-white">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        {template.title}
                      </h2>
                      {record && (
                        <span className="bg-rose-100 px-2.5 py-0.5 font-mono text-xs font-black text-rose-800">
                          누적 {record.errorCount}회
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                      <div className="min-w-0 overflow-hidden border border-rose-200 bg-rose-50 p-2.5">
                        <div className="font-black text-rose-800">오류 사례</div>
                        <pre className="mt-1 whitespace-pre-wrap break-words font-mono">
                          {record?.lastWrongInput || template.wrongExample}
                        </pre>
                      </div>
                      <div className="min-w-0 overflow-hidden border border-teal-200 bg-teal-50 p-2.5">
                        <div className="font-black text-teal-800">표준 문법</div>
                        <pre className="mt-1 whitespace-pre-wrap break-words font-mono">
                          {template.correctExample}
                        </pre>
                      </div>
                    </div>

                    <p className="mt-2 text-xs font-bold text-slate-700">
                      핵심: {renderInlineMarkdownText(template.ruleTip)}
                    </p>
                    <div className="mt-2 border border-dashed border-slate-400 bg-slate-50 p-2.5 text-xs font-black">
                      확인 문항: {renderInlineMarkdownText(template.quizPrompt)}
                      <div className="mt-2.5 flex items-end gap-2 text-slate-500">
                        <span className="shrink-0">답:</span>
                        <span className="flex-1 border-b border-slate-400 pb-0.5" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {includeAnswers && (
              <div className="print-page-break space-y-3 pt-4">
                <header className="print-ink-light border-l-8 border-sky-400 bg-[#0B1020] px-5 py-3 text-white">
                  <div className="font-mono text-[10px] font-black tracking-widest text-sky-300">
                    복습 확인 정답지
                  </div>
                  <h2 className="text-lg font-black">오답 복습 퀴즈 정답지</h2>
                </header>
                {fallbackItems.map(({ tag, template }, idx) =>
                  template ? (
                    <div key={tag} className="text-sm font-bold">
                      {idx + 1}번 정답:{' '}
                      <code className="bg-[#0B1020] px-2 py-0.5 font-mono text-xs text-amber-300">
                        {template.quizAnswer}
                      </code>
                    </div>
                  ) : null
                )}
              </div>
            )}
          </div>
        )}

        {/* 4. CERTIFICATE */}
        {type === 'certificate' && (
          <div className="relative flex min-h-[240mm] flex-col items-center justify-between border-[10px] border-[#0B1020] bg-white p-8 text-center sm:p-10">
            <div className="pointer-events-none absolute left-3 top-3 h-10 w-10 border-l-4 border-t-4 border-[#C59B43]" />
            <div className="pointer-events-none absolute right-3 top-3 h-10 w-10 border-r-4 border-t-4 border-sky-600" />
            <div className="pointer-events-none absolute bottom-3 left-3 h-10 w-10 border-b-4 border-l-4 border-sky-600" />
            <div className="pointer-events-none absolute bottom-3 right-3 h-10 w-10 border-b-4 border-r-4 border-[#C59B43]" />

            <div className="space-y-2 pt-2">
              <div className="mx-auto mb-3 flex justify-center">
                <GuildCrest id={profile?.avatarId ?? 'fox'} size={60} />
              </div>
              <div className="print-ink-light inline-block bg-[#0B1020] px-4 py-1 font-mono text-xs font-black tracking-[0.22em] text-amber-300">
                SCRIPT GUILD · ARCANA ARCHIVE
              </div>
              <h1 className="pt-2 text-4xl font-black tracking-widest text-[#0F172A]">수 료 증 서</h1>
              <div className="font-mono text-xs font-bold tracking-[0.2em] text-sky-700">
                CERTIFICATE OF MARKDOWN ARCHITECTURE
              </div>
            </div>

            <div className="my-6 space-y-5">
              <div className="text-3xl font-black text-[#0F172A] underline decoration-[#C59B43] decoration-4 underline-offset-8">
                {certName.trim() || profile?.nickname || '명예 기록관'}
              </div>
              <p className="mx-auto max-w-lg text-base font-semibold leading-loose text-slate-700">
                위 사람은 <strong>스크립트 길드: 마크다운 아카이브 연대기</strong>에서 표준 문법부터
                GFM 데이터 구조화, 웹 접근성 및 실무 프로젝트 문서 설계 과정을 성실히 수련하였음을 증명합니다.
              </p>

              <div className="mx-auto inline-flex flex-wrap justify-center gap-4 border-2 border-[#0B1020] bg-slate-50 px-6 py-3 font-mono text-xs font-black text-[#0F172A] sm:gap-6">
                <span>
                  등급:{' '}
                  {profile
                    ? `${RANK_INFO[profile.rankLevel].badge} · Lv.${profile.rankLevel} ${RANK_INFO[profile.rankLevel].title}`
                    : '아카데미 수료'}
                </span>
                <span>누적 XP: {profile?.xp ?? 0}</span>
                <span>
                  완료: {completedCount}/{totalStageCount}
                </span>
              </div>
            </div>

            <div className="space-y-3 pb-2">
              <div className="font-mono text-xs font-bold text-slate-500">
                발급일: {issueDate || '-'}
              </div>
              <div className="print-ink-light mx-auto flex h-20 w-20 rotate-45 items-center justify-center border-4 border-[#C59B43] bg-[#0B1020] shadow">
                <span className="-rotate-45 font-mono text-xs font-black tracking-widest text-amber-300">
                  길드인장
                </span>
              </div>
              <div className="pt-1 text-lg font-black text-[#0F172A]">
                스크립트 길드 마스터 케인
              </div>
            </div>
          </div>
        )}

        {/* 5. FULL HANDBOOK */}
        {type === 'handbook' && (
          <div className="space-y-6">
            <div className="print-ink-light relative flex min-h-[240mm] flex-col justify-between overflow-hidden bg-[#0B1020] p-10 text-white sm:p-12">
              <div className="h-2 w-40 bg-amber-300" />
              <div>
                <div className="mb-4">
                  <GuildCrest id={profile?.avatarId ?? 'fox'} size={64} />
                </div>
                <div className="font-mono text-xs font-black tracking-[0.22em] text-sky-300">
                  SCRIPT GUILD · COMPLETE FIELD MANUAL
                </div>
                <h1 className="mt-3 text-4xl font-black leading-tight text-white">
                  마크다운 아카이브 연대기
                  <span className="mt-2 block text-2xl text-amber-300">전체 마스터 핸드북</span>
                </h1>
                <p className="mt-4 max-w-md text-sm font-medium leading-relaxed text-slate-300">
                  Prologue 튜토리얼부터 Chapter 6 실무 README · PR Diff · 웹 접근성 규율까지 전 과정을 수록한 공식 핸드북입니다.
                </p>
              </div>

              <div className="border-t border-amber-300/35 pt-5 text-left text-xs font-bold">
                <div className="mb-2 flex items-center gap-1.5 font-mono text-sm font-black text-sky-300">
                  <BookOpen className="h-4 w-4" />
                  <span>수록 목차</span>
                </div>
                <div className="grid grid-cols-1 gap-1 text-slate-200">
                  {CHAPTER_STUDY_SHEETS.map((s) => (
                    <div key={s.chapterId} className="font-mono">
                      [{formatChapterLabel(s.chapterId)}] {s.title}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {CHAPTER_STUDY_SHEETS.map((sheet) => (
              <section key={sheet.chapterId} className="print-page-break space-y-4 pt-2">
                <header className="print-ink-light border-l-8 border-amber-400 bg-[#0B1020] px-5 py-3 text-white">
                  <div className="font-mono text-[10px] font-black tracking-widest text-sky-300">
                    {formatChapterLabel(sheet.chapterId)} · 문법 요약
                  </div>
                  <h2 className="text-xl font-black">{sheet.title}</h2>
                </header>

                <div className="grid grid-cols-1 gap-2">
                  {sheet.summaryPoints.map((pt, i) => (
                    <div
                      key={i}
                      className="print-block flex items-center justify-between gap-4 border border-slate-300 border-l-4 border-l-sky-600 p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-black text-[#0F172A]">{pt.label}</div>
                        <div className="text-slate-600">
                          {renderInlineMarkdownText(pt.description)}
                        </div>
                      </div>
                      <code className="shrink-0 bg-[#0B1020] px-2 py-1 font-mono text-sky-300">
                        {pt.syntax}
                      </code>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5 pt-2">
                  {RUNE_CODEX.filter((r) => r.chapterId === sheet.chapterId).map((rune) => (
                    <div
                      key={rune.id}
                      className="print-block grid grid-cols-2 gap-3 border border-slate-300 p-2.5"
                    >
                      <div className="min-w-0 overflow-hidden">
                        <div className="font-mono text-xs font-black text-sky-700">{rune.title}</div>
                        <pre className="mt-1 whitespace-pre-wrap break-words bg-[#0B1020] p-2 font-mono text-[11px] text-slate-100">
                          {rune.exampleMarkdown}
                        </pre>
                      </div>
                      <div className="min-w-0 overflow-hidden">
                        <div className="font-mono text-xs font-black text-teal-700">출력 결과</div>
                        <div
                          className="md-prose mt-1 text-xs text-slate-900"
                          dangerouslySetInnerHTML={{
                            __html: runeHtmlMap[rune.id] ?? '',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
