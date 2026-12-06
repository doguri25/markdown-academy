import type { ChangeSpec, EditorState } from '@codemirror/state';

export type WrapActionKey = '**' | '*' | '~~' | '`';

export const WRAP_PAIRS: Record<WrapActionKey, [string, string, string]> = {
  '**': ['**', '**', '굵은글씨'],
  '*': ['*', '*', '기울임'],
  '~~': ['~~', '~~', '취소선'],
  '`': ['`', '`', '코드'],
};

export const LINE_PREFIX_KEYS = new Set(['# ', '## ', '- ', '1. ', '> ', '- [ ] ']);
const LIST_MARKER_RE = /^(?:[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+[.)]\s+|>\s?)/;
const HEADING_RE = /^#{1,6}\s+/;

export interface ActionEditResult {
  changes: ChangeSpec;
  selection: { anchor: number; head: number };
}

function countTrailing(text: string, endIdx: number, ch: string, max: number): number {
  let count = 0;
  while (count < max && endIdx - 1 - count >= 0 && text[endIdx - 1 - count] === ch) {
    count++;
  }
  return count;
}

function countLeading(text: string, startIdx: number, ch: string, max: number): number {
  let count = 0;
  while (count < max && startIdx + count < text.length && text[startIdx + count] === ch) {
    count++;
  }
  return count;
}

/**
 * Computes a smart inline wrap/toggle edit spec:
 * - Trims leading/trailing whitespace outside markers on non-empty selections.
 * - Unwraps when markers already wrap either side of the selection (including `**word**` + `*` -> `***word***`).
 */
export function computeWrapSpec(
  doc: string,
  from: number,
  to: number,
  actionKey: WrapActionKey
): ActionEditResult {
  const [prefix, suffix, fallback] = WRAP_PAIRS[actionKey];
  const selFrom = Math.max(0, Math.min(from, to));
  const selTo = Math.min(doc.length, Math.max(from, to));

  if (selFrom === selTo) {
    const insert = `${prefix}${fallback}${suffix}`;
    return {
      changes: { from: selFrom, to: selTo, insert },
      selection: {
        anchor: selFrom + prefix.length,
        head: selFrom + prefix.length + fallback.length,
      },
    };
  }

  const raw = doc.slice(selFrom, selTo);
  const leadingWs = /^\s*/.exec(raw)?.[0] ?? '';
  const trailingWs = /\s*$/.exec(raw)?.[0] ?? '';
  const innerStart = selFrom + leadingWs.length;
  const innerEnd = selTo - trailingWs.length;

  if (innerStart >= innerEnd) {
    const insert = `${prefix}${fallback}${suffix}`;
    return {
      changes: { from: selFrom, to: selTo, insert },
      selection: {
        anchor: selFrom + prefix.length,
        head: selFrom + prefix.length + fallback.length,
      },
    };
  }

  const inner = doc.slice(innerStart, innerEnd);

  // Case 1: The selection itself includes wrapping markers (e.g., "**word**").
  if (actionKey === '**') {
    if (inner.startsWith('***') && inner.endsWith('***') && inner.length > 6) {
      const unwrapped = `*${inner.slice(3, -3)}*`;
      return {
        changes: { from: innerStart, to: innerEnd, insert: unwrapped },
        selection: { anchor: innerStart, head: innerStart + unwrapped.length },
      };
    }
    if (inner.startsWith('**') && inner.endsWith('**') && inner.length > 4) {
      const unwrapped = inner.slice(2, -2);
      return {
        changes: { from: innerStart, to: innerEnd, insert: unwrapped },
        selection: { anchor: innerStart, head: innerStart + unwrapped.length },
      };
    }
  } else if (actionKey === '*') {
    if (inner.startsWith('***') && inner.endsWith('***') && inner.length > 6) {
      const unwrapped = `**${inner.slice(3, -3)}**`;
      return {
        changes: { from: innerStart, to: innerEnd, insert: unwrapped },
        selection: { anchor: innerStart, head: innerStart + unwrapped.length },
      };
    }
    if (inner.startsWith('*') && inner.endsWith('*') && !inner.startsWith('**') && inner.length > 2) {
      const unwrapped = inner.slice(1, -1);
      return {
        changes: { from: innerStart, to: innerEnd, insert: unwrapped },
        selection: { anchor: innerStart, head: innerStart + unwrapped.length },
      };
    }
  } else if (
    inner.startsWith(prefix) &&
    inner.endsWith(suffix) &&
    inner.length > prefix.length + suffix.length
  ) {
    const unwrapped = inner.slice(prefix.length, inner.length - suffix.length);
    return {
      changes: { from: innerStart, to: innerEnd, insert: unwrapped },
      selection: { anchor: innerStart, head: innerStart + unwrapped.length },
    };
  }

  // Case 2: Markers sit immediately outside the selected word(s).
  if (actionKey === '*' || actionKey === '**') {
    const sharedStars = Math.min(
      countTrailing(doc, innerStart, '*', 3),
      countLeading(doc, innerEnd, '*', 3)
    );
    if (actionKey === '**' && sharedStars >= 2) {
      return {
        changes: { from: innerStart - 2, to: innerEnd + 2, insert: inner },
        selection: { anchor: innerStart - 2, head: innerStart - 2 + inner.length },
      };
    }
    if (actionKey === '*' && (sharedStars === 1 || sharedStars === 3)) {
      return {
        changes: { from: innerStart - 1, to: innerEnd + 1, insert: inner },
        selection: { anchor: innerStart - 1, head: innerStart - 1 + inner.length },
      };
    }
  } else if (
    innerStart >= prefix.length &&
    innerEnd + suffix.length <= doc.length &&
    doc.slice(innerStart - prefix.length, innerStart) === prefix &&
    doc.slice(innerEnd, innerEnd + suffix.length) === suffix
  ) {
    return {
      changes: {
        from: innerStart - prefix.length,
        to: innerEnd + suffix.length,
        insert: inner,
      },
      selection: {
        anchor: innerStart - prefix.length,
        head: innerStart - prefix.length + inner.length,
      },
    };
  }

  // Case 3: Wrap the trimmed inner text, keeping surrounding whitespace outside markers.
  const insert = `${prefix}${inner}${suffix}`;
  return {
    changes: { from: innerStart, to: innerEnd, insert },
    selection: {
      anchor: innerStart + prefix.length,
      head: innerStart + prefix.length + inner.length,
    },
  };
}

/**
 * Block-level prefix: applied at the start of every line touched by the selection
 * (after indentation) instead of replacing selected text. Re-applying the same
 * prefix toggles it off; a different heading/list marker is swapped in place.
 */
export function computeLinePrefixSpec(
  state: EditorState,
  actionKey: string
): ActionEditResult | null {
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

  if (changes.length === 0) return null;
  const changeSet = state.changes(changes);
  return {
    changes: changeSet,
    selection: sel.empty
      ? {
          anchor: changeSet.mapPos(sel.head, 1),
          head: changeSet.mapPos(sel.head, 1),
        }
      : {
          anchor: changeSet.mapPos(startLine.from, -1),
          head: changeSet.mapPos(endLine.to, 1),
        },
  };
}
