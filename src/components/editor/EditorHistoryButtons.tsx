'use client';

import { useRef, type MutableRefObject } from 'react';
import { Redo2, Undo2 } from 'lucide-react';

interface EditorHistoryButtonsProps {
  canUndo: boolean;
  canRedo: boolean;
  actionHandlerRef: MutableRefObject<((key: string) => void) | null>;
}

export function EditorHistoryButtons({
  canUndo,
  canRedo,
  actionHandlerRef,
}: EditorHistoryButtonsProps) {
  const lastPointerFireRef = useRef<{ key: 'UNDO' | 'REDO'; time: number } | null>(null);

  const handlePointerDown = (key: 'UNDO' | 'REDO', enabled: boolean, pointerType: string, button: number) => {
    if (!enabled) return;
    if (pointerType === 'mouse' && button === 0) {
      lastPointerFireRef.current = { key, time: performance.now() };
      actionHandlerRef.current?.(key);
    }
  };

  const handleClick = (key: 'UNDO' | 'REDO', enabled: boolean) => {
    if (!enabled) return;
    const last = lastPointerFireRef.current;
    if (last && last.key === key && performance.now() - last.time < 500) {
      lastPointerFireRef.current = null;
      return;
    }
    actionHandlerRef.current?.(key);
  };

  return (
    <>
      <button
        type="button"
        aria-label="실행 취소"
        title="실행 취소 (Ctrl/Cmd + Z)"
        disabled={!canUndo}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') e.preventDefault();
          handlePointerDown('UNDO', canUndo, e.pointerType, e.button);
        }}
        onClick={() => handleClick('UNDO', canUndo)}
        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-900 hover:border-amber-400/70 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
      >
        <Undo2 className="h-3.5 w-3.5" />
        <span>실행 취소</span>
      </button>
      <button
        type="button"
        aria-label="다시 실행"
        title="다시 실행 (Ctrl/Cmd + Shift + Z)"
        disabled={!canRedo}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') e.preventDefault();
          handlePointerDown('REDO', canRedo, e.pointerType, e.button);
        }}
        onClick={() => handleClick('REDO', canRedo)}
        className="inline-flex items-center rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-900 hover:border-amber-400/70 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>
    </>
  );
}
