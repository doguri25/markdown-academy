'use client';

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  History,
  PenLine,
  Sparkles,
  TerminalSquare,
  X,
} from 'lucide-react';
import { RUNE_CODEX } from '@/engine/curriculum/runes';
import { renderMarkdownToHtml } from '@/engine/markdown/pipeline';
import { soundManager } from '@/engine/vn/soundManager';
import { TopHud } from '@/components/game-ui/TopHud';
import { GameButton } from '@/components/game-ui/GameButton';
import { EditorHistoryButtons } from '@/components/editor/EditorHistoryButtons';
import { MobileSymbolToolbar } from '@/components/editor/MobileSymbolToolbar';
import { useAuthStore } from '@/stores/useAuthStore';

const MarkdownEditor = dynamic(
  () => import('@/components/editor/MarkdownEditor').then((m) => m.MarkdownEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[420px] items-center justify-center rounded-lg border border-amber-500/25 bg-[var(--bg-muted)] text-sm font-bold">
        문서 에디터 불러오는 중...
      </div>
    ),
  }
);

const STORAGE_KEY = 'script_guild_sandbox_v1';

const TEMPLATES: Array<{ label: string; content: string }> = [
  {
    label: '프로젝트 README',
    content:
      '# 프로젝트 아키텍처 개요\n\n> [!TIP]\n> 이 템플릿을 수정해 실무용 README.md 초안을 작성해 보세요.\n\n## 주요 기능\n- [x] 실시간 마크다운 렌더링\n- [ ] 팀 문서 배포하기\n\n## 설치 및 실행\n```bash\nnpm install\nnpm run dev\n```\n',
  },
  {
    label: '실무 회의록',
    content:
      '---\ntitle: 주간 설계 회의록\ndate: 2026-12-06\n---\n\n# 주간 설계 회의록\n\n| 담당자 | 안건 | 진행 상태 |\n| :--- | :--- | :---: |\n| 루나 | 기초 문법 체계 검수 | 완료 |\n| 세라 | 실전 템플릿 배포 | 진행 중 |\n\n## 후속 조치\n- [ ] 차주 월요일 초안 리뷰\n',
  },
];

type Banner = { kind: 'rune'; title: string } | { kind: 'restored' } | null;

export function SandboxClient() {
  const searchParams = useSearchParams();
  const runeId = searchParams.get('rune');
  const rune = useMemo(
    () => (runeId ? (RUNE_CODEX.find((r) => r.id === runeId) ?? null) : null),
    [runeId]
  );

  const profile = useAuthStore((s) => s.profile);
  const initialContent = rune
    ? `<!-- 문법 도감: ${rune.title} -->\n\n${rune.exampleMarkdown}\n`
    : TEMPLATES[0]!.content;
  const [code, setCode] = useState(initialContent);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [fontSize, setFontSize] = useState(16);
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const [copied, setCopied] = useState(false);
  const [banner, setBanner] = useState<Banner>(rune ? { kind: 'rune', title: rune.title } : null);
  const actionHandlerRef = useRef<((key: string) => void) | null>(null);
  const restoredRef = useRef(false);
  const lastRuneIdRef = useRef<string | null>(rune?.id ?? null);
  const deferredCode = useDeferredValue(code);
  const html = useMemo(() => renderMarkdownToHtml(deferredCode), [deferredCode]);

  const stats = useMemo(() => {
    const lines = deferredCode.length === 0 ? 0 : deferredCode.split('\n').length;
    return { lines, chars: deferredCode.length };
  }, [deferredCode]);

  useEffect(() => {
    soundManager.setTrack('ch5');
  }, []);

  // Apply ?rune= seed when navigating from Codex
  useEffect(() => {
    const nextId = rune?.id ?? null;
    if (nextId && nextId !== lastRuneIdRef.current) {
      lastRuneIdRef.current = nextId;
      setCode(`<!-- 문법 도감: ${rune!.title} -->\n\n${rune!.exampleMarkdown}\n`);
      setBanner({ kind: 'rune', title: rune!.title });
    }
  }, [rune]);

  // Restore the previous session (only when not launched from a Codex rune)
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    if (rune) return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && saved !== TEMPLATES[0]!.content && saved.trim().length > 0) {
        setCode(saved);
        setBanner({ kind: 'restored' });
      }
    } catch {
      // storage unavailable (private mode) — ignore
    }
  }, [rune]);

  // Debounced persistence
  useEffect(() => {
    if (!restoredRef.current) return;
    const t = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, code);
      } catch {
        // quota / private mode — ignore
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [code]);

  const codeRef = useRef(code);
  codeRef.current = code;

  const handleDownloadMd = useCallback(() => {
    soundManager.playSfx('success');
    const blob = new Blob([codeRef.current], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'script-guild-note.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(codeRef.current);
      soundManager.playSfx('success');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      soundManager.playSfx('error');
    }
  }, []);

  // Ctrl/Cmd + S → download .md
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleDownloadMd();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleDownloadMd]);

  const loadTemplate = (content: string) => {
    if (code !== content && code.trim().length > 0 && !TEMPLATES.some((t) => t.content === code)) {
      if (!window.confirm('작성 중인 내용을 템플릿으로 바꿀까요?')) return;
    }
    soundManager.playSfx('click');
    setCode(content);
    setBanner(null);
  };

  return (
    <div className="cyber-grid-bg min-h-screen pb-14">
      {profile && <TopHud />}

      <main className="mx-auto max-w-7xl space-y-4 px-4 pt-6 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href={profile ? '/map' : '/'}
              className="mb-1 inline-flex items-center gap-1 text-sm font-bold text-sky-700 dark:text-sky-300"
            >
              <ArrowLeft className="h-4 w-4" /> 돌아가기
            </Link>
            <h1 className="flex items-center gap-2.5 text-2xl font-black md:text-3xl">
              <TerminalSquare className="h-7 w-7 text-teal-600 dark:text-teal-300" />
              <span>자유 마크다운 연습장</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => loadTemplate(t.content)}
                className="cyber-clip-sm inline-flex min-h-[42px] items-center gap-1.5 border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-900 hover:border-amber-400/70 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 md:text-sm"
              >
                <FileText className="h-4 w-4 text-sky-600 dark:text-sky-300" />
                {t.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="마크다운 원문 복사"
              className="cyber-clip-sm inline-flex min-h-[42px] items-center gap-1.5 border border-sky-500/50 bg-sky-100 px-3 py-1.5 text-xs font-bold text-sky-900 hover:bg-sky-200 dark:bg-sky-500/15 dark:text-sky-100 dark:hover:bg-sky-500/25 md:text-sm"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? '복사됨' : '마크다운 복사'}
            </button>

            <GameButton variant="gold" size="md" onClick={handleDownloadMd} title="Ctrl/Cmd + S">
              <Download className="h-4 w-4" />
              .md 파일 저장
            </GameButton>
          </div>
        </div>

        {banner && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-lg border border-amber-400/45 bg-amber-400/10 px-3.5 py-2 text-sm font-bold text-amber-900 dark:text-amber-100"
          >
            <span className="inline-flex items-center gap-2">
              {banner.kind === 'rune' ? (
                <>
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  문법 도감 「{banner.title}」 예제를 불러왔습니다. 자유롭게 고쳐 보세요.
                </>
              ) : (
                <>
                  <History className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  지난번에 작성하던 문서를 복원했습니다.
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="알림 닫기"
              className="rounded p-1 hover:bg-amber-400/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <MobileSymbolToolbar actionHandlerRef={actionHandlerRef} />

        {/* Mobile View Tabs */}
        <div role="tablist" aria-label="작성 / 결과 전환" className="flex gap-2 lg:hidden">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'edit'}
            onClick={() => {
              soundManager.playSfx('click');
              setMobileTab('edit');
            }}
            className={`btn-game flex-1 py-2.5 text-sm ${
              mobileTab === 'edit'
                ? 'border-sky-300/60 bg-indigo-600 text-white'
                : 'border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
            }`}
          >
            <PenLine className="h-4 w-4" />
            작성하기
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'preview'}
            onClick={() => {
              soundManager.playSfx('click');
              setMobileTab('preview');
            }}
            className={`btn-game flex-1 py-2.5 text-sm ${
              mobileTab === 'preview'
                ? 'border-teal-300/60 bg-teal-500 text-slate-950'
                : 'border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
            }`}
          >
            <Eye className="h-4 w-4" />
            결과 보기
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div
            className={`card-game min-h-[460px] min-w-0 flex-col gap-2 overflow-hidden p-4 ${
              mobileTab === 'preview' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-[var(--text-sub)]">
                {stats.lines}줄 · {stats.chars.toLocaleString()}자
              </span>
              <div className="flex items-center gap-1.5">
                <EditorHistoryButtons
                  canUndo={historyState.canUndo}
                  canRedo={historyState.canRedo}
                  actionHandlerRef={actionHandlerRef}
                />
                <button
                  type="button"
                  aria-label="글자 작게"
                  disabled={fontSize <= 13}
                  onClick={() => setFontSize((s) => Math.max(13, s - 2))}
                  className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-900 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                >
                  가-
                </button>
                <button
                  type="button"
                  aria-label="글자 크게"
                  disabled={fontSize >= 24}
                  onClick={() => setFontSize((s) => Math.min(24, s + 2))}
                  className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-900 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                >
                  가+
                </button>
              </div>
            </div>
            <div className="min-h-[420px] flex-1">
              <MarkdownEditor
                value={code}
                onChange={setCode}
                onHistoryChange={setHistoryState}
                actionHandlerRef={actionHandlerRef}
                fontSize={fontSize}
              />
            </div>
          </div>
          <div
            className={`card-game min-h-[460px] min-w-0 overflow-auto p-5 ${
              mobileTab === 'edit' ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="md-prose" dangerouslySetInnerHTML={{ __html: html }} />
          </div>
        </div>
      </main>
    </div>
  );
}
