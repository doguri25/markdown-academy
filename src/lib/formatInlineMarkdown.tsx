import { Fragment, type ReactNode } from 'react';

const INLINE_CODE_CLASS =
  'mx-0.5 rounded border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[0.88em] font-bold text-sky-800 dark:text-sky-200';

/**
 * Single-pass recursive inline Markdown formatter for VN dialogue, instructions,
 * hints, and study sheets without parsing or injecting raw HTML.
 * Supports CommonMark multi-backtick code spans (`` ` ``, `` ```js ``),
 * ***bold italic***, **bold** (including nested code spans), ~~strike~~, and *italic*.
 */
export function renderInlineMarkdownText(input: string): ReactNode {
  if (!input) return input;
  return parseInline(input, 'r');
}

function renderCodeSpan(rawInner: string, key: string): ReactNode {
  // CommonMark rule: strip 1 leading + 1 trailing space when both present and content is non-empty
  let content = rawInner;
  if (
    content.length >= 2 &&
    content.startsWith(' ') &&
    content.endsWith(' ') &&
    content.trim().length > 0
  ) {
    content = content.slice(1, -1);
  }
  return (
    <code key={key} className={INLINE_CODE_CLASS}>
      {content}
    </code>
  );
}

function parseInline(text: string, keyPrefix: string, allowEmphasis = true): ReactNode {
  const nodes: ReactNode[] = [];
  let buffer = '';
  let i = 0;
  let tokenIdx = 0;

  const flushBuffer = () => {
    if (buffer) {
      nodes.push(buffer);
      buffer = '';
    }
  };

  while (i < text.length) {
    const ch = text[i]!;

    // 1. Backtick code spans (`...`, ``...``, ```...```)
    if (ch === '`') {
      let tickCount = 1;
      while (text[i + tickCount] === '`') tickCount++;

      // Find matching closing run of exact length `tickCount`
      let searchIdx = i + tickCount;
      let closeStart = -1;
      while (searchIdx < text.length) {
        if (text[searchIdx] === '`') {
          let runLen = 1;
          while (text[searchIdx + runLen] === '`') runLen++;
          if (runLen === tickCount) {
            closeStart = searchIdx;
            break;
          }
          searchIdx += runLen;
        } else {
          searchIdx++;
        }
      }

      if (closeStart !== -1) {
        const inner = text.slice(i + tickCount, closeStart);
        if (!inner.includes('\n')) {
          flushBuffer();
          nodes.push(renderCodeSpan(inner, `${keyPrefix}-c-${tokenIdx++}`));
          i = closeStart + tickCount;
          continue;
        }
      }

      // Unmatched backticks: emit literally without corrupting rest of sentence
      buffer += text.slice(i, i + tickCount);
      i += tickCount;
      continue;
    }

    if (allowEmphasis) {
      // 2. Triple emphasis ***...***
      if (text.startsWith('***', i)) {
        const end = findClosingDelimiter(text, i + 3, '***');
        if (end !== -1) {
          flushBuffer();
          nodes.push(
            <strong
              key={`${keyPrefix}-bi-${tokenIdx++}`}
              className="font-black italic text-amber-700 dark:text-amber-300"
            >
              {parseInline(text.slice(i + 3, end), `${keyPrefix}-bi-${tokenIdx}`)}
            </strong>
          );
          i = end + 3;
          continue;
        }
      }

      // 3. Bold **...** (may wrap inline code like **샵(`#`)**)
      if (text.startsWith('**', i)) {
        const end = findClosingDelimiter(text, i + 2, '**');
        if (end !== -1) {
          flushBuffer();
          nodes.push(
            <strong
              key={`${keyPrefix}-b-${tokenIdx++}`}
              className="font-black text-amber-700 dark:text-amber-300"
            >
              {parseInline(text.slice(i + 2, end), `${keyPrefix}-b-${tokenIdx}`)}
            </strong>
          );
          i = end + 2;
          continue;
        }
      }

      // 4. Strikethrough ~~...~~
      if (text.startsWith('~~', i)) {
        const end = findClosingDelimiter(text, i + 2, '~~');
        if (end !== -1) {
          flushBuffer();
          nodes.push(
            <del key={`${keyPrefix}-s-${tokenIdx++}`} className="line-through opacity-75">
              {parseInline(text.slice(i + 2, end), `${keyPrefix}-s-${tokenIdx}`)}
            </del>
          );
          i = end + 2;
          continue;
        }
      }

      // 5. Italic *...* (only if opening * is followed by non-space non-* char)
      if (ch === '*' && i + 1 < text.length && !/\s|\*/.test(text[i + 1]!)) {
        const end = findClosingSingleAsterisk(text, i + 1);
        if (end !== -1) {
          flushBuffer();
          nodes.push(
            <em
              key={`${keyPrefix}-i-${tokenIdx++}`}
              className="italic text-sky-700 dark:text-sky-200"
            >
              {parseInline(text.slice(i + 1, end), `${keyPrefix}-i-${tokenIdx}`)}
            </em>
          );
          i = end + 1;
          continue;
        }
      }
    }

    buffer += ch;
    i++;
  }

  flushBuffer();
  if (nodes.length === 1 && typeof nodes[0] === 'string') return nodes[0];
  return nodes.map((n, idx) => (typeof n === 'string' ? <Fragment key={`${keyPrefix}-t-${idx}`}>{n}</Fragment> : n));
}

function findClosingDelimiter(text: string, start: number, delim: string): number {
  let i = start;
  while (i < text.length) {
    if (text[i] === '`') {
      let tickLen = 1;
      while (text[i + tickLen] === '`') tickLen++;
      let s = i + tickLen;
      let matched = false;
      while (s < text.length) {
        if (text[s] === '`') {
          let r = 1;
          while (text[s + r] === '`') r++;
          if (r === tickLen) {
            i = s + r;
            matched = true;
            break;
          }
          s += r;
        } else {
          s++;
        }
      }
      if (!matched) i += tickLen;
      continue;
    }

    if (text[i] === '\n') return -1;
    if (text.startsWith(delim, i) && i > start && !/\s/.test(text[i - 1]!)) {
      return i;
    }
    i++;
  }
  return -1;
}

function findClosingSingleAsterisk(text: string, start: number): number {
  let i = start;
  while (i < text.length) {
    if (text[i] === '`') {
      let tickLen = 1;
      while (text[i + tickLen] === '`') tickLen++;
      let s = i + tickLen;
      let matched = false;
      while (s < text.length) {
        if (text[s] === '`') {
          let r = 1;
          while (text[s + r] === '`') r++;
          if (r === tickLen) {
            i = s + r;
            matched = true;
            break;
          }
          s += r;
        } else {
          s++;
        }
      }
      if (!matched) i += tickLen;
      continue;
    }

    if (text[i] === '\n') return -1;
    if (
      text[i] === '*' &&
      text[i - 1] !== '\\' &&
      text[i + 1] !== '*' &&
      i > start &&
      !/\s/.test(text[i - 1]!)
    ) {
      return i;
    }
    i++;
  }
  return -1;
}
