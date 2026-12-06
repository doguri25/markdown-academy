import type { Metadata } from 'next';
import { RUNE_CODEX } from '@/engine/curriculum/runes';
import { renderMarkdownToHtml } from '@/engine/markdown/pipeline';
import { CodexClient } from './CodexClient';

export const metadata: Metadata = {
  title: '아카데미 문법 도감',
};

export default function CodexPage() {
  const runeHtmlMap: Record<string, string> = Object.fromEntries(
    RUNE_CODEX.map((rune) => [rune.id, renderMarkdownToHtml(rune.exampleMarkdown)])
  );

  return <CodexClient runeHtmlMap={runeHtmlMap} />;
}
