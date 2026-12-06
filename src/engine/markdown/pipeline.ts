import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkFrontmatter from 'remark-frontmatter';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import { createLowlight } from 'lowlight';
import { toText } from 'hast-util-to-text';
import type { Element, ElementContent, Root } from 'hast';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import bash from 'highlight.js/lib/languages/bash';
import python from 'highlight.js/lib/languages/python';
import json from 'highlight.js/lib/languages/json';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import markdownLang from 'highlight.js/lib/languages/markdown';
import diff from 'highlight.js/lib/languages/diff';
import yaml from 'highlight.js/lib/languages/yaml';
import sql from 'highlight.js/lib/languages/sql';
import { remarkAcademyExtensions } from '@/engine/markdown/remarkAlerts';
import { markdownSanitizeSchema } from '@/engine/markdown/sanitizeSchema';

// Direct lowlight registry with ONLY our 11 curriculum languages (avoids rehype-highlight pulling 37 languages)
const lowlight = createLowlight({
  javascript,
  js: javascript,
  typescript,
  ts: typescript,
  bash,
  sh: bash,
  shell: bash,
  python,
  py: python,
  json,
  html: xml,
  xml,
  css,
  markdown: markdownLang,
  md: markdownLang,
  diff,
  yaml,
  yml: yaml,
  sql,
});

function rehypeCuratedHighlight() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element, _index, parent) => {
      if (
        node.tagName !== 'code' ||
        !parent ||
        parent.type !== 'element' ||
        parent.tagName !== 'pre'
      ) {
        return;
      }

      const classes = Array.isArray(node.properties?.className)
        ? (node.properties.className as Array<string | number>)
        : [];
      let lang = '';
      for (const cls of classes) {
        const s = String(cls);
        if (s.startsWith('language-')) {
          lang = s.slice(9).toLowerCase();
          break;
        }
      }
      if (!lang || !lowlight.registered(lang)) return;

      const text = toText(node, { whitespace: 'pre' });
      const result = lowlight.highlight(lang, text);
      node.children = result.children as ElementContent[];
      node.properties = {
        ...node.properties,
        className: [...classes.map(String), 'hljs'],
      };
    });
  };
}

function rehypeSecureExternalLinks() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName !== 'a' || !node.properties) return;
      const href = String(node.properties.href ?? '');
      if (/^https?:\/\//i.test(href)) {
        node.properties.target = '_blank';
        node.properties.rel = ['noopener', 'noreferrer'];
      }
    });
  };
}

// Fast-path processor skips rehypeRaw (parse5 serialization+reparse) when no raw HTML tags appear
const fastProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkFrontmatter, ['yaml'])
  .use(remarkAcademyExtensions)
  .use(remarkRehype, { allowDangerousHtml: false })
  .use(rehypeSanitize, markdownSanitizeSchema)
  .use(rehypeSecureExternalLinks)
  .use(rehypeCuratedHighlight)
  .use(rehypeStringify);

const htmlProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkFrontmatter, ['yaml'])
  .use(remarkAcademyExtensions)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw)
  .use(rehypeSanitize, markdownSanitizeSchema)
  .use(rehypeSecureExternalLinks)
  .use(rehypeCuratedHighlight)
  .use(rehypeStringify);

const HAS_HTML_TAG_REGEX = /<\/?[a-z]/i;
const MAX_LRU_ENTRIES = 64;
const renderCache = new Map<string, string>();

export function renderMarkdownToHtml(markdown: string): string {
  const input = markdown || '';
  if (input.length <= 50_000) {
    const cached = renderCache.get(input);
    if (cached !== undefined) {
      renderCache.delete(input);
      renderCache.set(input, cached);
      return cached;
    }
  }

  try {
    const processor = HAS_HTML_TAG_REGEX.test(input) ? htmlProcessor : fastProcessor;
    const html = String(processor.processSync(input));
    if (input.length <= 50_000) {
      if (renderCache.size >= MAX_LRU_ENTRIES) {
        const oldestKey = renderCache.keys().next().value;
        if (oldestKey !== undefined) renderCache.delete(oldestKey);
      }
      renderCache.set(input, html);
    }
    return html;
  } catch {
    return '<p>마크다운을 해석하는 중 오류가 발생했습니다.</p>';
  }
}
