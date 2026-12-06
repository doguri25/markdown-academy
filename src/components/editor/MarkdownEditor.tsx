'use client';

import { useEffect, useRef } from 'react';
import { Annotation, Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentLess,
  indentMore,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import {
  LINE_PREFIX_KEYS,
  WRAP_PAIRS,
  computeLinePrefixSpec,
  computeWrapSpec,
  type WrapActionKey,
} from '@/engine/markdown/editorActions';
import { soundManager } from '@/engine/vn/soundManager';

interface MarkdownEditorProps {
  value: string;
  onChange: (next: string) => void;
  onSubmitShortcut?: () => void;
  onHistoryChange?: (state: { canUndo: boolean; canRedo: boolean }) => void;
  editorViewRef?: React.MutableRefObject<EditorView | null>;
  /** Receives a toolbar dispatcher so parents can trigger actions without importing CodeMirror. */
  actionHandlerRef?: React.MutableRefObject<((key: string) => void) | null>;
  fontSize?: number;
}

const externalSyncAnnotation = Annotation.define<boolean>();

function createFontTheme(size: number) {
  return EditorView.theme({
    '&': {
      height: '100%',
      fontSize: `${size}px`,
      backgroundColor: 'transparent',
    },
  });
}

export function MarkdownEditor({
  value,
  onChange,
  onSubmitShortcut,
  onHistoryChange,
  editorViewRef,
  actionHandlerRef,
  fontSize = 16,
}: MarkdownEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const fontCompartmentRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  const onSubmitRef = useRef(onSubmitShortcut);
  const onHistoryChangeRef = useRef(onHistoryChange);
  const lastEmittedRef = useRef(value);
  const lastCanUndoRef = useRef(false);
  const lastCanRedoRef = useRef(false);
  onChangeRef.current = onChange;
  onSubmitRef.current = onSubmitShortcut;
  onHistoryChangeRef.current = onHistoryChange;

  useEffect(() => {
    if (!hostRef.current) return;

    const baseTheme = EditorView.theme({
      '.cm-scroller': {
        fontFamily: 'var(--font-mono), ui-monospace, monospace',
        lineHeight: '1.65',
        padding: '12px 6px',
      },
      '.cm-content': {
        caretColor: '#4f46e5',
      },
      '.cm-gutters': {
        backgroundColor: 'transparent',
        borderRight: '2px solid rgba(79, 70, 229, 0.15)',
        color: '#94a3b8',
      },
      '&.cm-focused': {
        outline: 'none',
      },
    });

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        history(),
        markdown(),
        EditorView.lineWrapping,
        placeholder('여기에 마크다운 문서를 작성해 보세요...'),
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              onSubmitRef.current?.();
              return true;
            },
          },
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        baseTheme,
        fontCompartmentRef.current.of(createFontTheme(fontSize)),
        EditorView.updateListener.of((update) => {
          const canUndo = undoDepth(update.state) > 0;
          const canRedo = redoDepth(update.state) > 0;
          if (canUndo !== lastCanUndoRef.current || canRedo !== lastCanRedoRef.current) {
            lastCanUndoRef.current = canUndo;
            lastCanRedoRef.current = canRedo;
            onHistoryChangeRef.current?.({ canUndo, canRedo });
          }

          if (!update.docChanged) return;
          const isExternalSync = update.transactions.some((tr) =>
            tr.annotation(externalSyncAnnotation)
          );
          if (isExternalSync) return;

          soundManager.playSfx('type');
          const nextDoc = update.state.doc.toString();
          lastEmittedRef.current = nextDoc;
          onChangeRef.current(nextDoc);
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: hostRef.current,
    });
    viewRef.current = view;
    lastEmittedRef.current = value;
    lastCanUndoRef.current = false;
    lastCanRedoRef.current = false;
    onHistoryChangeRef.current?.({ canUndo: false, canRedo: false });

    if (editorViewRef) {
      editorViewRef.current = view;
    }
    if (actionHandlerRef) {
      actionHandlerRef.current = (key: string) => applySmartMarkdownAction(view, key);
    }

    return () => {
      view.destroy();
      viewRef.current = null;
      if (editorViewRef) {
        editorViewRef.current = null;
      }
      if (actionHandlerRef) {
        actionHandlerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconfigure fontSize in-place without destroying EditorView or Undo history
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: fontCompartmentRef.current.reconfigure(createFontTheme(fontSize)),
    });
  }, [fontSize]);

  // Sync external programmatic value changes (skip redundant check on user keystrokes)
  useEffect(() => {
    if (value === lastEmittedRef.current) return;
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (value !== currentDoc) {
      lastEmittedRef.current = value;
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
        annotations: externalSyncAnnotation.of(true),
      });
    } else {
      lastEmittedRef.current = value;
    }
  }, [value]);

  return (
    <div
      ref={hostRef}
      className="h-full min-h-[240px] w-full overflow-auto rounded-2xl border-2 border-indigo-950/20 bg-[var(--bg-canvas)] lg:min-h-0"
    />
  );
}

/**
 * Ensures any freshly dragged/double-clicked DOM selection in `contentDOM` is
 * flushed into CodeMirror's `state.selection` BEFORE `view.focus()` runs.
 */
function syncDomSelectionIfNeeded(view: EditorView): void {
  const doc = view.dom.ownerDocument;
  const domSel = doc.getSelection();
  if (!domSel || domSel.rangeCount === 0 || !domSel.anchorNode || !domSel.focusNode) {
    return;
  }
  if (!view.contentDOM.contains(domSel.anchorNode) || !view.contentDOM.contains(domSel.focusNode)) {
    return;
  }
  try {
    const anchor = view.posAtDOM(domSel.anchorNode, domSel.anchorOffset);
    const head = view.posAtDOM(domSel.focusNode, domSel.focusOffset);
    const cur = view.state.selection.main;
    if (anchor !== cur.anchor || head !== cur.head) {
      view.dispatch({ selection: { anchor, head } });
    }
  } catch {
    // Fallback cleanly to CodeMirror state if a DOM node is transient
  }
}

export function applySmartMarkdownAction(view: EditorView | null, actionKey: string): void {
  if (!view) return;
  soundManager.playSfx('toolbar');

  if (actionKey === 'UNDO') {
    view.focus();
    undo(view);
    return;
  }
  if (actionKey === 'REDO') {
    view.focus();
    redo(view);
    return;
  }

  // Sync any pending DOM selection before focusing, since view.focus() resets DOM selection to state.
  syncDomSelectionIfNeeded(view);
  view.focus();

  if (actionKey === 'INDENT') {
    indentMore(view);
    return;
  }
  if (actionKey === 'OUTDENT') {
    indentLess(view);
    return;
  }

  if (LINE_PREFIX_KEYS.has(actionKey)) {
    const spec = computeLinePrefixSpec(view.state, actionKey);
    if (spec) {
      view.dispatch({ ...spec, scrollIntoView: true });
    }
    return;
  }

  const sel = view.state.selection.main;
  if (actionKey in WRAP_PAIRS) {
    const spec = computeWrapSpec(
      view.state.doc.toString(),
      sel.from,
      sel.to,
      actionKey as WrapActionKey
    );
    view.dispatch({ ...spec, scrollIntoView: true });
    return;
  }

  const selectedText = view.state.sliceDoc(sel.from, sel.to);
  const templates: Record<string, string> = {
    '---': '\n---\n',
    '\\': '\\*',
    '[]()': `[${selectedText || '링크이름'}](https://example.com)`,
    '![]()': `![${selectedText || '이미지설명'}](https://placehold.co/320x120/4f46e5/ffffff?text=Rune)`,
    '```': `\n\`\`\`js\n${selectedText || 'console.log("Hello");'}\n\`\`\`\n`,
    '|': '\n| 항목 | 설명 |\n| :--- | :--- |\n| 내용 | 값 |\n',
    '[^1]': '[^1]\n\n[^1]: 각주 설명을 적으세요.',
    '<details>': '\n<details>\n<summary>클릭해서 펼치기</summary>\n\n숨긴 내용\n\n</details>\n',
    '> [!TIP]': '\n> [!TIP]\n> 핵심 팁 내용을 입력하세요.\n',
  };

  const insert = templates[actionKey] ?? actionKey;
  view.dispatch({
    changes: { from: sel.from, to: sel.to, insert },
    selection: { anchor: sel.from + insert.length },
    scrollIntoView: true,
  });
}
