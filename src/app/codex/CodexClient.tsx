'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Search,
  Sparkles,
  TerminalSquare,
  X,
} from 'lucide-react';
import { RUNE_CODEX, type RuneEntry } from '@/engine/curriculum/runes';
import { soundManager } from '@/engine/vn/soundManager';
import { renderInlineMarkdownText } from '@/lib/formatInlineMarkdown';
import { TopHud } from '@/components/game-ui/TopHud';
import { useAuthStore } from '@/stores/useAuthStore';

const CATEGORIES: Array<'전체' | RuneEntry['category']> = [
  '전체',
  '기초',
  '목록·인용',
  '링크·코드',
  'GFM 확장',
  '고급·품질',
  '실전·실무',
];

export function CodexClient({ runeHtmlMap }: { runeHtmlMap: Record<string, string> }) {
  const profile = useAuthStore((s) => s.profile);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'전체' | RuneEntry['category']>('전체');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    soundManager.setTrack('ch5');
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RUNE_CODEX.filter((r) => {
      if (category !== '전체' && r.category !== category) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.symbol.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const handleCopy = async (id: string, text: string) => {
    soundManager.playSfx('choice');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard unavailable');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedId(null);
      copyTimerRef.current = null;
    }, 1500);
  };

  return (
    <div className="cyber-grid-bg min-h-screen pb-14">
      {profile && <TopHud />}

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href={profile ? '/map' : '/'}
              className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-sky-700 dark:text-sky-300"
            >
              <ArrowLeft className="h-4 w-4" /> 돌아가기
            </Link>
            <h1 className="flex items-center gap-2.5 text-2xl font-black md:text-3xl">
              <BookOpen className="h-7 w-7 text-amber-500 dark:text-amber-300" />
              <span>아카데미 문법 도감</span>
            </h1>
            <p className="mt-1 text-sm font-medium text-[var(--text-sub)]">
              입문부터 실무까지 모든 마크다운 문법을 검색하고 예제를 복사해 즉시 활용해 보세요.
            </p>
          </div>
        </div>

        {/* Search & Category Filter */}
        <div className="card-game cyber-clip space-y-3 p-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-sub)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && query.length > 0) {
                  e.preventDefault();
                  setQuery('');
                }
              }}
              placeholder="문법 이름이나 기호를 검색하세요 (예: 표, 체크리스트, 각주, alerts, diff)"
              aria-label="문법 도감 검색"
              className="w-full rounded-lg border border-slate-300 bg-[var(--bg-canvas)] py-3 pl-11 pr-11 text-base font-bold focus:border-amber-400 focus:outline-none dark:border-slate-600"
            />
            {query.length > 0 && (
              <button
                type="button"
                aria-label="검색어 지우기"
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--text-sub)] hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    soundManager.playSfx('click');
                    setCategory(cat);
                  }}
                  className={`cyber-clip-sm border px-3.5 py-1.5 text-xs font-bold transition md:text-sm ${
                    category === cat
                      ? 'border-amber-200 bg-amber-300 text-slate-950'
                      : 'border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <span className="cyber-clip-sm border border-sky-500/35 bg-sky-500/10 px-3 py-1 font-mono text-xs font-bold text-sky-800 dark:text-sky-200">
              총 {filtered.length} / {RUNE_CODEX.length}개 항목
            </span>
          </div>
        </div>

        {/* Codex Cards */}
        {filtered.length === 0 ? (
          <div className="card-game cyber-clip p-8 text-center">
            <p className="text-base font-bold text-[var(--text-sub)]">
              &ldquo;{query}&rdquo;에 해당하는 문법 항목을 찾지 못했습니다.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('전체');
              }}
              className="btn-game mt-4 border-amber-200 bg-amber-300 px-4 py-2 text-sm font-black text-slate-950"
            >
              검색 필터 초기화
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((rune) => (
              <div key={rune.id} className="card-game flex min-w-0 flex-col justify-between p-5">
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="cyber-clip-sm bg-sky-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-700 dark:text-sky-300">
                        {rune.chapterId === 0 ? 'Prologue' : `Ch.${rune.chapterId}`} · {rune.category}
                      </span>
                      <h2 className="mt-1.5 text-xl font-black">{rune.title}</h2>
                    </div>
                    <code className="shrink-0 rounded border border-amber-400/40 bg-[var(--bg-muted)] px-2.5 py-1 font-mono text-xs font-bold text-amber-800 dark:text-amber-300">
                      {rune.symbol}
                    </code>
                  </div>

                  <p className="mt-2 text-sm font-medium text-[var(--text-sub)]">
                    {renderInlineMarkdownText(rune.summary)}
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="min-w-0 rounded-lg border border-slate-700 bg-[#0B1020] p-3 text-xs text-slate-100">
                      <div className="mb-1 flex items-center justify-between font-mono text-[11px] font-bold text-amber-300">
                        <span>코드 예시</span>
                        <button
                          type="button"
                          onClick={() => void handleCopy(rune.id, rune.exampleMarkdown)}
                          className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 hover:bg-white/20"
                        >
                          {copiedId === rune.id ? (
                            <>
                              <Check className="h-3 w-3 text-teal-300" /> 복사됨
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> 복사
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="overflow-x-auto whitespace-pre-wrap font-mono leading-relaxed">
                        {rune.exampleMarkdown}
                      </pre>
                    </div>

                    <div className="min-w-0 overflow-x-auto rounded-lg border border-slate-300/70 bg-[var(--bg-canvas)] p-3 dark:border-slate-700">
                      <div className="mb-1 font-mono text-[11px] font-black text-sky-700 dark:text-sky-300">
                        렌더링 결과
                      </div>
                      <div
                        className="md-prose text-xs"
                        dangerouslySetInnerHTML={{
                          __html: runeHtmlMap[rune.id] ?? '',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                  <div className="min-w-0 flex-1">
                    <Sparkles className="mr-1 inline h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                    {renderInlineMarkdownText(rune.tip)}
                  </div>
                  <Link
                    href={`/sandbox?rune=${rune.id}`}
                    onClick={() => soundManager.playSfx('click')}
                    className="cyber-clip-sm inline-flex shrink-0 items-center gap-1 border border-teal-500/50 bg-teal-500/15 px-2.5 py-1 font-bold text-teal-800 hover:bg-teal-500/25 dark:text-teal-200"
                  >
                    <TerminalSquare className="h-3.5 w-3.5" />
                    연습장에서 해보기
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
