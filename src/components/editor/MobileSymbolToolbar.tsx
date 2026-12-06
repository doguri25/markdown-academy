'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

// NOTE: deliberately does NOT import MarkdownEditor/CodeMirror so this toolbar can ship in
// the initial chunk while the heavy editor stays lazily split.

interface ToolbarItem {
  key: string;
  label: string;
  title: string;
}

const ALL_TOOLBAR_ITEMS: ToolbarItem[] = [
  { key: '# ', label: '# H1', title: '1단계 제목' },
  { key: '## ', label: '## H2', title: '2단계 제목' },
  { key: '**', label: '**굵게**', title: '굵게 감싸기' },
  { key: '*', label: '*기울임*', title: '기울임 감싸기' },
  { key: '~~', label: '~~취소~~', title: '취소선' },
  { key: '- ', label: '- 목록', title: '순서 없는 목록' },
  { key: '1. ', label: '1. 순서', title: '순서 있는 목록' },
  { key: 'INDENT', label: '들여쓰기 →', title: '하위 목록 들여쓰기' },
  { key: 'OUTDENT', label: '← 내어쓰기', title: '내어쓰기' },
  { key: '> ', label: '> 인용', title: '인용구' },
  { key: '\\', label: '\\*', title: '이스케이프' },
  { key: '---', label: '--- 구분선', title: '수평 구분선' },
  { key: '[]()', label: '[]() 링크', title: '링크 삽입' },
  { key: '![]()', label: '![]() 이미지', title: '이미지 삽입' },
  { key: '`', label: '`코드`', title: '인라인 코드' },
  { key: '```', label: '``` 블록', title: '코드블록' },
  { key: '|', label: '| 표', title: 'GFM 표 삽입' },
  { key: '- [ ] ', label: '[ ] 체크', title: '체크리스트' },
  { key: '[^1]', label: '[^1] 각주', title: '각주 추가' },
  { key: '<details>', label: '<details> 접기', title: '<details> 토글' },
  { key: '> [!TIP]', label: '[!TIP] 콜아웃', title: 'GitHub Alert 콜아웃' },
];

export const MobileSymbolToolbar = memo(function MobileSymbolToolbar({
  actionHandlerRef,
  onAction,
  highlightedKeys = [],
}: {
  actionHandlerRef?: React.MutableRefObject<((key: string) => void) | null>;
  onAction?: (key: string) => void;
  highlightedKeys?: string[];
}) {
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const lastPointerFireRef = useRef<{ key: string; time: number } | null>(null);

  const fireAction = useCallback(
    (key: string) => {
      if (onAction) {
        onAction(key);
      } else {
        actionHandlerRef?.current?.(key);
      }
    },
    [onAction, actionHandlerRef]
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const onViewportChange = () => {
      // Pinch-zoom also shrinks the visual viewport — don't mistake it for a soft keyboard.
      if (vv.scale > 1.05) {
        setKeyboardOffset(0);
        return;
      }
      const diff = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardOffset(diff > 80 ? diff : 0);
    };
    vv.addEventListener('resize', onViewportChange);
    vv.addEventListener('scroll', onViewportChange);
    return () => {
      vv.removeEventListener('resize', onViewportChange);
      vv.removeEventListener('scroll', onViewportChange);
    };
  }, []);

  const { highlightSet, sortedItems } = useMemo(() => {
    const hSet = new Set(highlightedKeys);
    const items = [
      ...ALL_TOOLBAR_ITEMS.filter((it) => hSet.has(it.key)),
      ...ALL_TOOLBAR_ITEMS.filter((it) => !hSet.has(it.key)),
    ];
    return { highlightSet: hSet, sortedItems: items };
  }, [highlightedKeys]);

  return (
    <div
      role="toolbar"
      aria-label="마크다운 기호 입력"
      style={{ bottom: keyboardOffset ? `${keyboardOffset}px` : undefined }}
      className={`${
        keyboardOffset > 0 ? 'fixed left-0 right-0 z-40 shadow-2xl' : 'relative'
      } w-full max-w-full min-w-0 overflow-hidden rounded-lg border border-amber-500/25 bg-[var(--bg-muted)] p-2`}
    >
      <div className="flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-0.5">
        {sortedItems.map((item) => {
          const isHot = highlightSet.has(item.key);
          return (
            <button
              key={item.key}
              type="button"
              title={item.title}
              aria-label={item.title}
              onMouseDown={(e) => {
                e.preventDefault();
              }}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button === 0) {
                  e.preventDefault();
                  lastPointerFireRef.current = { key: item.key, time: performance.now() };
                  fireAction(item.key);
                }
              }}
              onClick={() => {
                const last = lastPointerFireRef.current;
                if (last && last.key === item.key && performance.now() - last.time < 500) {
                  lastPointerFireRef.current = null;
                  return;
                }
                fireAction(item.key);
              }}
              className={`cyber-clip-sm shrink-0 min-h-[44px] border px-3.5 py-2 font-mono text-sm font-black active:brightness-95 transition ${
                isHot
                  ? 'border-amber-200 bg-amber-300 text-slate-950 shadow-sm hover:bg-amber-200'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-amber-400/70'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
});
