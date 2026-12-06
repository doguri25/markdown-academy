'use client';

import { useEffect, useRef } from 'react';
import { Annotation, Compartment, EditorState, type ChangeSpec } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentLess, indentMore } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { soundManager } from '@/engine/vn/soundManager';

interface MarkdownEditorProps {
  value: string;
  onChange: (next: string) => void;
  onSubmitShortcut?: () => void;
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
  editorViewRef,
  actionHandlerRef,
  fontSize = 16,
}: MarkdownEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const fontCompartmentRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  const onSubmitRef = useRef(onSubmitShortcut);
  const lastEmittedRef = useRef(value);
  onChangeRef.current = onChange;
  onSubmitRef.current = onSubmitShortcut;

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

export function applySmartMarkdownAction(view: EditorView | null, actionKey: string): void {
  if (!view) return;
  soundManager.playSfx('toolbar');
  view.focus();

  if (actionKey === 'INDENT') {
    indentMore(view);
    return;
  }
  if (actionKey === 'OUTDENT') {
    indentLess(view);
    return;
  }

  const sel = view.state.selection.main;
  const selectedText = view.state.sliceDoc(sel.from, sel.to);

  if (LINE_PREFIX_KEYS.has(actionKey)) {
    applyLinePrefix(view, actionKey);
    return;
  }
  const wrapPairs: Record<string, [string, string, string]> = {
    '**': ['**', '**', '굵은글씨'],
    '*': ['*', '*', '기울임'],
    '~~': ['~~', '~~', '취소선'],
    '`': ['`', '`', '코드'],
  };

  if (wrapPairs[actionKey]) {
    const [prefix, suffix, fallback] = wrapPairs[actionKey]!;
    const inner = selectedText || fallback;
    const insert = `${prefix}${inner}${suffix}`;
    view.dispatch({
      changes: { from: sel.from, to: sel.to, insert },
      selection: {
        anchor: sel.from + prefix.length,
        head: sel.from + prefix.length + inner.length,
      },
    });
    return;
  }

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
  });
}

const LINE_PREFIX_KEYS = new Set(['# ', '## ', '- ', '1. ', '> ', '- [ ] ']);
const LIST_MARKER_RE = /^(?:[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+[.)]\s+|>\s?)/;
const HEADING_RE = /^#{1,6}\s+/;

/**
 * Block-level prefix: applied at the start of every line touched by the selection
 * (after indentation) instead of replacing selected text. Re-applying the same
 * prefix toggles it off; a different heading/list marker is swapped in place.
 */
function applyLinePrefix(view: EditorView, actionKey: string): void {
  const { state } = view;
  const sel = state.selection.main;
  const startLine = state.doc.lineAt(sel.from);
  let endLine = state.doc.lineAt(sel.to);
  if (!sel.empty && endLine.number > startLine.number && sel.to === endLine.from) {
    endLine = state.doc.line(endLine.number - 1);
  }
  const multiLine = endLine.number > startLine.number;

  const changes: ChangeSpec[] = [];
  let ordinal = 0;
  for (let ln = startLine.number; ln <= endLine.number; ln++) {
    const line = state.doc.line(ln);
    if (multiLine && line.text.trim().length === 0) continue;
    const indent = /^\s*/.exec(line.text)?.[0] ?? '';
    const body = line.text.slice(indent.length);
    const from = line.from + indent.length;

    if (actionKey === '# ' || actionKey === '## ') {
      const m = HEADING_RE.exec(body);
      if (m && m[0] === actionKey) {
        changes.push({ from, to: from + m[0].length, insert: '' });
      } else {
        changes.push({ from, to: from + (m ? m[0].length : 0), insert: actionKey });
      }
      continue;
    }

    const prefix = actionKey === '1. ' ? `${++ordinal}. ` : actionKey;
    const m = LIST_MARKER_RE.exec(body);
    const sameKind = m
      ? actionKey === '1. '
        ? /^\d+[.)]\s+$/.test(m[0])
        : m[0] === actionKey
      : false;
    if (m && sameKind) {
      changes.push({ from, to: from + m[0].length, insert: '' });
    } else {
      // Quotes nest in front of list markers; list markers swap each other.
      const replaceLen = m && actionKey !== '> ' && !m[0].startsWith('>') ? m[0].length : 0;
      changes.push({ from, to: from + replaceLen, insert: prefix });
    }
  }

  if (changes.length === 0) return;
  const changeSet = state.changes(changes);
  view.dispatch({
    changes: changeSet,
    selection: sel.empty
      ? { anchor: changeSet.mapPos(sel.head, 1) }
      : { anchor: changeSet.mapPos(startLine.from, -1), head: changeSet.mapPos(endLine.to, 1) },
    scrollIntoView: true,
  });
}
