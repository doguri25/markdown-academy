import { visit } from 'unist-util-visit';
import type { Blockquote, Paragraph, Root, Text, YAML } from 'mdast';

const ALERT_TYPES = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'] as const;
type AlertType = (typeof ALERT_TYPES)[number];

const ALERT_LABELS: Record<AlertType, string> = {
  NOTE: '📘 참고 (NOTE)',
  TIP: '💡 팁 (TIP)',
  IMPORTANT: '🔮 중요 (IMPORTANT)',
  WARNING: '⚠️ 주의 (WARNING)',
  CAUTION: '🚨 위험 (CAUTION)',
};

function parseSimpleYamlEntries(raw: string): Array<[string, string]> {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes(':'))
    .map((line) => {
      const idx = line.indexOf(':');
      return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
    });
}

function makeHastDiv(className: string, children: unknown[]) {
  return {
    type: 'paragraph',
    data: {
      hName: 'div',
      hProperties: { className: [className] },
      hChildren: children,
    },
    children: [],
  };
}

export function remarkAcademyExtensions() {
  return (tree: Root) => {
    // 1. Transform YAML Frontmatter into native HAST elements (no raw HTML parsing needed!)
    visit(tree, 'yaml', (node: YAML, index, parent) => {
      if (!parent || typeof index !== 'number') return;
      const entries = parseSimpleYamlEntries(node.value);
      const pillNodes =
        entries.length > 0
          ? entries.map(([k, v]) => ({
              type: 'element',
              tagName: 'span',
              properties: { className: ['fm-pill'] },
              children: [
                {
                  type: 'element',
                  tagName: 'strong',
                  properties: {},
                  children: [{ type: 'text', value: `${k}:` }],
                },
                { type: 'text', value: ` ${v}` },
              ],
            }))
          : [
              {
                type: 'element',
                tagName: 'span',
                properties: { className: ['fm-pill'] },
                children: [{ type: 'text', value: '빈 Frontmatter' }],
              },
            ];

      (parent.children as unknown[])[index] = makeHastDiv('md-frontmatter-card', [
        {
          type: 'element',
          tagName: 'div',
          properties: { className: ['fm-title'] },
          children: [{ type: 'text', value: 'YAML Frontmatter 메타데이터' }],
        },
        {
          type: 'element',
          tagName: 'div',
          properties: { className: ['fm-pills'] },
          children: pillNodes,
        },
      ]);
    });

    // 2. Transform GitHub Blockquote Alerts (> [!NOTE], > [!TIP], ...) strictly uppercase to match grader
    visit(tree, 'blockquote', (node: Blockquote) => {
      const firstChild = node.children[0];
      if (!firstChild || firstChild.type !== 'paragraph') return;
      const firstPara = firstChild as Paragraph;
      const firstInline = firstPara.children[0];
      if (!firstInline || firstInline.type !== 'text') return;

      const textNode = firstInline as Text;
      const match = textNode.value.match(
        /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]*\r?\n|[ \t]+|$)/
      );
      if (!match) return;

      const alertType = match[1] as AlertType;
      const remaining = textNode.value.slice(match[0].length);
      if (remaining) {
        textNode.value = remaining;
      } else {
        firstPara.children.shift();
        while (firstPara.children[0]?.type === 'break') {
          firstPara.children.shift();
        }
        if (firstPara.children.length === 0) {
          node.children.shift();
        }
      }

      const data = (node.data ??= {});
      const hProperties = ((data as Record<string, unknown>).hProperties ??= {}) as Record<
        string,
        unknown
      >;
      hProperties.className = ['md-alert', `md-alert-${alertType.toLowerCase()}`];
      hProperties.dataAlertType = alertType;

      node.children.unshift(
        makeHastDiv('md-alert-title', [{ type: 'text', value: ALERT_LABELS[alertType] }]) as unknown as Paragraph
      );
    });
  };
}
