import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkFrontmatter from 'remark-frontmatter';
import { visit } from 'unist-util-visit';
import { toString as mdastToString } from 'mdast-util-to-string';
import type {
  Blockquote,
  Code,
  Definition,
  Heading,
  Html,
  Image,
  ImageReference,
  InlineCode,
  Link,
  LinkReference,
  List,
  ListItem,
  Root,
  Table,
  Text,
  YAML,
} from 'mdast';

export type GradingRule =
  | {
      type: 'heading';
      depth: 1 | 2 | 3 | 4 | 5 | 6;
      textIncludes?: string;
      minCount?: number;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'emphasis';
      variant: 'strong' | 'emphasis' | 'delete';
      textIncludes?: string;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'list';
      ordered: boolean;
      minItems: number;
      nested?: boolean;
      taskList?: boolean;
      requireChecked?: boolean;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'blockquote';
      nested?: boolean;
      alertType?: 'NOTE' | 'TIP' | 'WARNING' | 'IMPORTANT' | 'CAUTION';
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'link';
      textIncludes?: string;
      urlIncludes?: string;
      forbidGenericText?: boolean;
      referenceOnly?: boolean;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'image';
      requireAlt: boolean;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'code';
      inline?: boolean;
      lang?: string;
      requireLang?: boolean;
      textIncludes?: string;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'table';
      minRows: number;
      minCols: number;
      align?: Array<'left' | 'center' | 'right'>;
      strictAlign?: boolean;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'footnote';
      minCount: number;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'frontmatter';
      requiredKeys: string[];
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'htmlDetails';
      requireSummary: boolean;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'thematicBreak';
      minCount: number;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'paragraph';
      minCount: number;
      syntaxTag: string;
      errorHint: string;
    }
  | {
      type: 'escapedChar';
      char: string;
      syntaxTag: string;
      errorHint: string;
    };

export type LintRuleName =
  | 'noHeadingSkip'
  | 'consistentListMarker'
  | 'requireImageAlt'
  | 'noGenericLinkText';

export interface RuleCheckResult {
  index: number;
  syntaxTag: string;
  label: string;
  passed: boolean;
  errorHint?: string;
}

export interface GradeResult {
  passed: boolean;
  score: number;
  stars: 0 | 1 | 2 | 3;
  failedChecks: Array<{ syntaxTag: string; errorHint: string }>;
  lintWarnings: Array<{ rule: LintRuleName; message: string }>;
  ruleResults: RuleCheckResult[];
}

export function getRuleChecklistLabel(rule: GradingRule): string {
  switch (rule.type) {
    case 'heading': {
      const base = `H${rule.depth} 제목`;
      return rule.minCount && rule.minCount > 1 ? `${base} (${rule.minCount}개+)` : base;
    }
    case 'emphasis':
      return rule.variant === 'strong'
        ? '굵게 (**)'
        : rule.variant === 'emphasis'
          ? '기울임 (*)'
          : '취소선 (~~)';
    case 'list':
      if (rule.taskList) {
        return rule.requireChecked ? '완료 체크리스트 (- [x])' : '체크리스트 (- [ ])';
      }
      if (rule.nested) return '중첩 목록';
      return rule.ordered
        ? `순서 목록 (${rule.minItems}개+)`
        : `비순서 목록 (${rule.minItems}개+)`;
    case 'blockquote':
      if (rule.alertType) return `[!${rule.alertType}] 콜아웃`;
      return rule.nested ? '중첩 인용구' : '인용구 (>)';
    case 'link':
      if (rule.referenceOnly) return '참조 링크';
      return rule.forbidGenericText ? '명확한 링크' : '링크';
    case 'image':
      return rule.requireAlt ? '이미지 + alt' : '이미지';
    case 'code':
      if (rule.inline) return '인라인 코드';
      if (rule.lang) return `${rule.lang} 코드블록`;
      return rule.requireLang ? '언어 지정 코드블록' : '코드블록';
    case 'table':
      return rule.align ? '열 정렬 표' : `${rule.minCols}열 표`;
    case 'footnote':
      return '각주 ([^1])';
    case 'frontmatter':
      return `Frontmatter (${rule.requiredKeys.join(', ')})`;
    case 'htmlDetails':
      return '<details> 토글';
    case 'thematicBreak':
      return '구분선 (---)';
    case 'paragraph':
      return `문단 (${rule.minCount}개+)`;
    case 'escapedChar':
      return `이스케이프 (\\${rule.char})`;
  }
}

interface NormalizedLink {
  text: string;
  url: string;
  isReference: boolean;
}

interface NormalizedImage {
  alt: string;
  url: string;
}

const GENERIC_LINK_TEXTS = new Set(['여기', '클릭', '링크', '바로가기', 'here', 'click', 'link']);

const astParser = unified().use(remarkParse).use(remarkGfm).use(remarkFrontmatter, ['yaml']);

export function parseMarkdownAst(markdown: string): Root {
  return astParser.parse(markdown || '') as Root;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function gradeMarkdown(
  markdown: string,
  rules: GradingRule[],
  lintRules: LintRuleName[] = [],
  hintsUsed = 0
): GradeResult {
  const raw = markdown ?? '';
  const tree = parseMarkdownAst(raw);

  const headings: Heading[] = [];
  const strongs: string[] = [];
  const emphases: string[] = [];
  const deletes: string[] = [];
  const lists: List[] = [];
  const blockquotes: Blockquote[] = [];
  const rawLinks: Link[] = [];
  const rawLinkRefs: LinkReference[] = [];
  const rawImages: Image[] = [];
  const rawImageRefs: ImageReference[] = [];
  const definitions = new Map<string, string>();
  const inlineCodes: InlineCode[] = [];
  const codeBlocks: Code[] = [];
  const tables: Table[] = [];
  const htmlNodes: Html[] = [];
  const yamls: YAML[] = [];
  const textNodes: Text[] = [];
  let footnoteDefCount = 0;
  let footnoteRefCount = 0;
  let thematicBreaks = 0;
  let paragraphs = 0;

  visit(tree, (node) => {
    switch (node.type) {
      case 'heading':
        headings.push(node as Heading);
        break;
      case 'strong':
        strongs.push(mdastToString(node));
        break;
      case 'emphasis':
        emphases.push(mdastToString(node));
        break;
      case 'delete':
        deletes.push(mdastToString(node));
        break;
      case 'list':
        lists.push(node as List);
        break;
      case 'blockquote':
        blockquotes.push(node as Blockquote);
        break;
      case 'link':
        rawLinks.push(node as Link);
        break;
      case 'linkReference':
        rawLinkRefs.push(node as LinkReference);
        break;
      case 'image':
        rawImages.push(node as Image);
        break;
      case 'imageReference':
        rawImageRefs.push(node as ImageReference);
        break;
      case 'definition': {
        const def = node as Definition;
        if (def.identifier && def.url) {
          definitions.set(def.identifier.toLowerCase(), def.url);
        }
        break;
      }
      case 'inlineCode':
        inlineCodes.push(node as InlineCode);
        break;
      case 'code':
        codeBlocks.push(node as Code);
        break;
      case 'table':
        tables.push(node as Table);
        break;
      case 'footnoteDefinition':
        footnoteDefCount++;
        break;
      case 'footnoteReference':
        footnoteRefCount++;
        break;
      case 'html':
        htmlNodes.push(node as Html);
        break;
      case 'yaml':
        yamls.push(node as YAML);
        break;
      case 'thematicBreak':
        thematicBreaks++;
        break;
      case 'paragraph':
        paragraphs++;
        break;
      case 'text':
        textNodes.push(node as Text);
        break;
    }
  });

  // Resolve inline + reference links and images uniformly
  const links: NormalizedLink[] = rawLinks.map((lnk) => ({
    text: mdastToString(lnk).trim(),
    url: lnk.url ?? '',
    isReference: false,
  }));
  for (const ref of rawLinkRefs) {
    const resolvedUrl = definitions.get(ref.identifier.toLowerCase()) ?? '';
    if (resolvedUrl) {
      links.push({
        text: mdastToString(ref).trim(),
        url: resolvedUrl,
        isReference: true,
      });
    }
  }

  const images: NormalizedImage[] = rawImages.map((img) => ({
    alt: img.alt ?? '',
    url: img.url ?? '',
  }));
  for (const imgRef of rawImageRefs) {
    const resolvedUrl = definitions.get(imgRef.identifier.toLowerCase()) ?? '';
    if (resolvedUrl) {
      images.push({
        alt: imgRef.alt ?? '',
        url: resolvedUrl,
      });
    }
  }

  // Strip fenced code blocks when scanning raw text for missing `# ` heading space
  const nonCodeText = raw.replace(/(^|\n)[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n[ \t]*\2[ \t]*(?=\n|$)|$)/g, '\n');

  const failedChecks: Array<{ syntaxTag: string; errorHint: string }> = [];
  const ruleResults: RuleCheckResult[] = [];
  const seenFailedTags = new Set<string>();
  const pushFailedCheck = (syntaxTag: string, errorHint: string) => {
    if (seenFailedTags.has(syntaxTag)) return;
    seenFailedTags.add(syntaxTag);
    failedChecks.push({ syntaxTag, errorHint });
  };

  for (let index = 0; index < rules.length; index++) {
    const rule = rules[index]!;
    let ok = false;
    let overrideFail: { syntaxTag: string; errorHint: string } | null = null;

    switch (rule.type) {
      case 'heading': {
        const matched = headings.filter((h) => {
          if (h.depth !== rule.depth) return false;
          if (rule.textIncludes) {
            return mdastToString(h).toLowerCase().includes(rule.textIncludes.toLowerCase());
          }
          return mdastToString(h).trim().length > 0;
        });
        ok = matched.length >= (rule.minCount ?? 1);
        if (!ok) {
          const missingSpaceRegex = new RegExp(`^#{${rule.depth}}[^\\s#]`, 'm');
          if (missingSpaceRegex.test(nonCodeText)) {
            overrideFail = {
              syntaxTag: 'heading_space',
              errorHint: '`#` 기호 바로 뒤에 공백을 한 칸 넣어야 제목으로 인식됩니다. (예: `# 제목`)',
            };
          }
        }
        break;
      }

      case 'emphasis': {
        const bucket =
          rule.variant === 'strong'
            ? strongs
            : rule.variant === 'emphasis'
              ? emphases
              : deletes;
        ok = bucket.some((txt) =>
          rule.textIncludes ? txt.includes(rule.textIncludes) : txt.trim().length > 0
        );
        break;
      }

      case 'list': {
        const matchingLists = lists.filter((l) => Boolean(l.ordered) === rule.ordered);
        ok = matchingLists.some((l) => {
          const itemCountOk = l.children.length >= rule.minItems;
          if (!itemCountOk) return false;

          if (rule.nested) {
            const hasNested = l.children.some((li: ListItem) =>
              li.children.some((c) => c.type === 'list')
            );
            if (!hasNested) return false;
          }

          if (rule.taskList) {
            const taskItems = l.children.filter((li: ListItem) => typeof li.checked === 'boolean');
            if (taskItems.length < rule.minItems) return false;
            if (rule.requireChecked && !taskItems.some((li: ListItem) => li.checked === true)) {
              return false;
            }
          }
          return true;
        });
        break;
      }

      case 'blockquote': {
        if (rule.alertType) {
          const alertRegex = new RegExp(`^\\[!${rule.alertType}\\](?:[ \\t]*\\r?\\n|[ \\t]+|$)`);
          ok = blockquotes.some((bq) => {
            const firstChild = bq.children[0];
            if (!firstChild || firstChild.type !== 'paragraph') return false;
            const firstInline = firstChild.children[0];
            if (!firstInline || firstInline.type !== 'text') return false;
            if (!alertRegex.test(firstInline.value)) return false;

            const remainingInFirst = firstInline.value.replace(alertRegex, '').trim();
            const hasOtherChildren =
              firstChild.children.length > 1 || bq.children.length > 1;
            if (!remainingInFirst && !hasOtherChildren) return false;

            const fullBody = mdastToString(bq).replace(alertRegex, '').trim();
            return fullBody.length > 0;
          });
        } else if (rule.nested) {
          ok = blockquotes.some((bq) =>
            bq.children.some((child) => child.type === 'blockquote')
          );
        } else {
          ok = blockquotes.some((bq) => mdastToString(bq).trim().length > 0);
        }
        break;
      }

      case 'link': {
        ok = links.some((lnk) => {
          if (rule.referenceOnly && !lnk.isReference) return false;
          if (!lnk.text || !lnk.url) return false;
          if (rule.forbidGenericText && GENERIC_LINK_TEXTS.has(lnk.text.toLowerCase())) {
            return false;
          }
          if (rule.textIncludes && !lnk.text.includes(rule.textIncludes)) return false;
          if (rule.urlIncludes && !lnk.url.includes(rule.urlIncludes)) return false;
          return true;
        });
        break;
      }

      case 'image': {
        ok = images.some((img) => {
          if (!img.url) return false;
          if (rule.requireAlt && !img.alt.trim()) return false;
          return true;
        });
        break;
      }

      case 'code': {
        if (rule.inline) {
          ok = inlineCodes.some((c) =>
            rule.textIncludes ? c.value.includes(rule.textIncludes) : c.value.trim().length > 0
          );
        } else {
          ok = codeBlocks.some((c) => {
            if (!c.value.trim()) return false;
            if (rule.requireLang && !(c.lang ?? '').trim()) return false;
            if (rule.lang && (c.lang ?? '').toLowerCase() !== rule.lang.toLowerCase()) {
              return false;
            }
            if (rule.textIncludes && !c.value.includes(rule.textIncludes)) return false;
            return true;
          });
        }
        break;
      }

      case 'table': {
        ok = tables.some((tbl) => {
          const rowCount = tbl.children.length;
          const colCount = tbl.children[0]?.children.length ?? 0;
          if (rowCount < rule.minRows || colCount < rule.minCols) return false;
          if (rule.align) {
            const actual = tbl.align ?? [];
            return rule.align.every((expected, i) => {
              const colAlign = actual[i] ?? null;
              if (!rule.strictAlign && expected === 'left') {
                return colAlign === 'left' || colAlign === null;
              }
              return colAlign === expected;
            });
          }
          return true;
        });
        break;
      }

      case 'footnote': {
        ok = footnoteDefCount >= rule.minCount && footnoteRefCount >= rule.minCount;
        break;
      }

      case 'frontmatter': {
        ok = yamls.some((y) => {
          const lines = y.value.split('\n');
          return rule.requiredKeys.every((key) =>
            lines.some((line) => new RegExp(`^${escapeRegExp(key)}\\s*:\\s*\\S+`).test(line.trim()))
          );
        });
        break;
      }

      case 'htmlDetails': {
        const joinedHtml = htmlNodes.map((h) => h.value).join('\n');
        const openMatch = /<details(?:\s[^>]*)?>/i.exec(joinedHtml);
        const closeMatch = /<\/details>/i.exec(joinedHtml);
        const summaryMatch = /<summary(?:\s[^>]*)?>([\s\S]*?)<\/summary>/i.exec(joinedHtml);
        const hasOrderedTags =
          openMatch !== null &&
          closeMatch !== null &&
          openMatch.index < closeMatch.index;
        const hasValidSummary =
          !rule.requireSummary ||
          (summaryMatch !== null &&
            summaryMatch[1]!.trim().length > 0 &&
            openMatch !== null &&
            closeMatch !== null &&
            summaryMatch.index > openMatch.index &&
            summaryMatch.index < closeMatch.index);
        ok = hasOrderedTags && hasValidSummary;
        break;
      }

      case 'thematicBreak': {
        ok = thematicBreaks >= rule.minCount;
        break;
      }

      case 'paragraph': {
        ok = paragraphs >= rule.minCount;
        break;
      }

      case 'escapedChar': {
        const escapedRegex = new RegExp(`(?:^|[^\\\\])(?:\\\\\\\\)*\\\\${escapeRegExp(rule.char)}`);
        ok = textNodes.some((node) => {
          const start = node.position?.start?.offset;
          const end = node.position?.end?.offset;
          if (typeof start === 'number' && typeof end === 'number') {
            return escapedRegex.test(raw.slice(start, end));
          }
          return false;
        });
        break;
      }
    }

    if (!ok) {
      const failTag = overrideFail?.syntaxTag ?? rule.syntaxTag;
      const failHint = overrideFail?.errorHint ?? rule.errorHint;
      pushFailedCheck(failTag, failHint);
      ruleResults.push({
        index,
        syntaxTag: failTag,
        label: getRuleChecklistLabel(rule),
        passed: false,
        errorHint: failHint,
      });
    } else {
      ruleResults.push({
        index,
        syntaxTag: rule.syntaxTag,
        label: getRuleChecklistLabel(rule),
        passed: true,
      });
    }
  }

  // Linting & Accessibility Rules
  const lintWarnings: Array<{ rule: LintRuleName; message: string }> = [];

  if (lintRules.includes('noHeadingSkip')) {
    for (let i = 1; i < headings.length; i++) {
      const prev = headings[i - 1]!.depth;
      const curr = headings[i]!.depth;
      if (curr - prev > 1) {
        lintWarnings.push({
          rule: 'noHeadingSkip',
          message: `제목 계층이 h${prev}에서 h${curr}로 건너뛰었습니다. 순차적으로 단계를 맞춰 주세요.`,
        });
        break;
      }
    }
  }

  if (lintRules.includes('consistentListMarker')) {
    const markers = new Set<string>();
    for (const list of lists) {
      if (list.ordered) continue;
      for (const li of list.children) {
        const start = li.position?.start?.offset;
        if (typeof start === 'number') {
          const marker = raw.slice(start).trimStart().charAt(0);
          if (marker === '-' || marker === '*' || marker === '+') {
            markers.add(marker);
          }
        }
      }
    }
    if (markers.size > 1) {
      lintWarnings.push({
        rule: 'consistentListMarker',
        message: '비순서 목록 기호(-, *, +)가 섞여 있습니다. 하나의 기호로 통일해 보세요.',
      });
    }
  }

  if (lintRules.includes('requireImageAlt')) {
    if (images.some((img) => !img.alt.trim())) {
      lintWarnings.push({
        rule: 'requireImageAlt',
        message: '이미지에 대체 텍스트(alt)가 비어 있습니다. 스크린 리더와 접근성을 위해 설명을 적어 주세요.',
      });
    }
  }

  if (lintRules.includes('noGenericLinkText')) {
    if (links.some((lnk) => GENERIC_LINK_TEXTS.has(lnk.text.toLowerCase()))) {
      lintWarnings.push({
        rule: 'noGenericLinkText',
        message: '"여기", "클릭" 같은 모호한 이름 대신 목적지가 드러나는 링크 텍스트를 사용하세요.',
      });
    }
  }

  const total = Math.max(1, rules.length);
  const failedRuleCount = Math.min(total, failedChecks.length);
  const passedCount = total - failedRuleCount;
  const baseScore = Math.round((passedCount / total) * 100);
  const passed = failedChecks.length === 0;

  let stars: 0 | 1 | 2 | 3 = 0;
  if (passed) {
    if (hintsUsed === 0 && lintWarnings.length === 0) {
      stars = 3;
    } else if (hintsUsed <= 1 && lintWarnings.length <= 1) {
      stars = 2;
    } else {
      stars = 1;
    }
  }

  return {
    passed,
    score: baseScore,
    stars,
    failedChecks,
    lintWarnings,
    ruleResults,
  };
}
