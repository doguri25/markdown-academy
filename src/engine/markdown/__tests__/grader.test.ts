import { createElement, Fragment } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { getRuleChecklistLabel, gradeMarkdown } from '@/engine/markdown/grader';
import { renderMarkdownToHtml } from '@/engine/markdown/pipeline';
import { ALL_STAGES, getStageById } from '@/engine/curriculum';
import { STAGE_SUMMARIES, TOTAL_STAGE_COUNT } from '@/engine/curriculum/metadata';
import { MISTAKE_QUIZ_BANK } from '@/engine/curriculum/worksheets';
import { renderInlineMarkdownText } from '@/lib/formatInlineMarkdown';

describe('Markdown AST Grader & Pipeline', () => {
  it('passes valid heading and catches missing space after #', () => {
    const stage = getStageById('1-2')!;
    const mission = stage.steps.find((s) => s.type === 'mission')!;
    if (mission.type !== 'mission') throw new Error('expected mission');

    const failRes = gradeMarkdown('#아카데미\n##목표', mission.rules);
    expect(failRes.passed).toBe(false);
    expect(failRes.failedChecks[0]?.syntaxTag).toBe('heading_space');

    const passRes = gradeMarkdown('# 아카데미\n\n## 목표', mission.rules);
    expect(passRes.passed).toBe(true);
    expect(passRes.stars).toBe(3);
  });

  it('passes targetPreviewMarkdown (100%, 3 stars) and ensures starterCode requires action across ALL 31 stages', () => {
    expect(ALL_STAGES.length).toBe(31);

    for (const stage of ALL_STAGES) {
      const mission = stage.steps.find((s) => s.type === 'mission');
      expect(mission).toBeDefined();
      if (!mission || mission.type !== 'mission') continue;

      const starterRes = gradeMarkdown(mission.starterCode, mission.rules, mission.lintRules ?? [], 0);
      expect(
        starterRes.passed && starterRes.stars === 3,
        `Stage ${stage.stageId} starterCode should not auto-pass 3 stars untouched`
      ).toBe(false);

      const targetRes = gradeMarkdown(
        mission.targetPreviewMarkdown,
        mission.rules,
        mission.lintRules ?? [],
        0
      );
      expect(targetRes.passed, `Stage ${stage.stageId} targetPreviewMarkdown failed`).toBe(true);
      expect(targetRes.score, `Stage ${stage.stageId} targetPreviewMarkdown score`).toBe(100);
      expect(targetRes.stars, `Stage ${stage.stageId} targetPreviewMarkdown stars`).toBe(3);
    }
  });

  it('grades Stage 3-2 reference links strictly (resolves linkReference + definition, rejects inline link)', () => {
    const stage = getStageById('3-2')!;
    const mission = stage.steps.find((s) => s.type === 'mission')!;
    if (mission.type !== 'mission') throw new Error('expected mission');

    const inlineOnly = gradeMarkdown(
      '세부 지침은 [마크다운 가이드](https://www.markdownguide.org)에서 확인하세요.',
      mission.rules
    );
    expect(inlineOnly.passed).toBe(false);

    const refLinkPass = gradeMarkdown(
      '세부 지침은 [마크다운 가이드][guide]에서 확인하세요.\n\n[guide]: https://www.markdownguide.org',
      mission.rules
    );
    expect(refLinkPass.passed).toBe(true);
    expect(refLinkPass.stars).toBe(3);
  });

  it('grades Ch.6 Grand Master Boss target solution with 3 stars', () => {
    const stage = getStageById('6-3')!;
    const mission = stage.steps.find((s) => s.type === 'mission')!;
    if (mission.type !== 'mission') throw new Error('expected mission');

    const res = gradeMarkdown(mission.targetPreviewMarkdown, mission.rules, mission.lintRules, 0);
    expect(res.passed).toBe(true);
    expect(res.stars).toBe(3);
  });

  it('prevents false positives on bash #comments and diff -/+ lines', () => {
    const res = gradeMarkdown(
      '# Title\n\n```bash\n#install comment\nnpm install\n```\n\n```diff\n- old()\n+ new()\n```\n\n- item 1\n- item 2',
      [
        { type: 'heading', depth: 1, syntaxTag: 'heading_h1', errorHint: 'h1' },
        { type: 'heading', depth: 2, syntaxTag: 'heading_h2', errorHint: 'h2' },
      ],
      ['consistentListMarker'],
      0
    );
    // Missing h2 should fail with heading_h2, NOT false heading_space from #install comment
    expect(res.passed).toBe(false);
    expect(res.failedChecks[0]?.syntaxTag).toBe('heading_h2');
    // Diff `-` inside ```diff``` must not trigger consistentListMarker warning
    expect(res.lintWarnings.some((w) => w.rule === 'consistentListMarker')).toBe(false);
  });

  it('flags linting & accessibility warnings (heading skip, generic link, missing alt)', () => {
    const res = gradeMarkdown(
      '# Title\n\n### Skipped\n\n![](pic.png)\n\n[여기](https://example.com)',
      [{ type: 'heading', depth: 1, syntaxTag: 'h1', errorHint: 'h1' }],
      ['noHeadingSkip', 'requireImageAlt', 'noGenericLinkText'],
      0
    );
    expect(res.passed).toBe(true);
    expect(res.lintWarnings.length).toBe(3);
    expect(res.stars).toBe(1);
  });

  it('renders GFM footnotes with matching href/id (no double user-content- prefix)', () => {
    const html = renderMarkdownToHtml('본문 각주[^1]\n\n[^1]: 보충 설명입니다.');
    expect(html).toContain('href="#user-content-fn-1"');
    expect(html).toContain('id="user-content-fn-1"');
    expect(html).not.toContain('user-content-user-content-');
  });

  it('sanitizes XSS and CSS UI-redressing payloads while preserving safe Alerts and details', () => {
    const html = renderMarkdownToHtml(
      '> [!TIP]\n> 안전 팁\n\n<details><summary>보기</summary>\n\n내용\n\n</details>\n\n<div class="fixed inset-0 z-50 bg-red-500">Hijack</div>\n\n<table><tr><td style="position:fixed;inset:0">x</td></tr></table>\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))'
    );
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('fixed inset-0');
    expect(html).not.toContain('position:fixed');
    expect(html).toContain('<details>');
    expect(html).toContain('<summary>');
    expect(html).toContain('md-alert-tip');
  });

  it('covers every curriculum rule syntaxTag in MISTAKE_QUIZ_BANK', () => {
    const missingTags: string[] = [];
    for (const stage of ALL_STAGES) {
      const mission = stage.steps.find((s) => s.type === 'mission');
      if (!mission || mission.type !== 'mission') continue;
      for (const rule of mission.rules) {
        if (!MISTAKE_QUIZ_BANK[rule.syntaxTag]) {
          missingTags.push(`${stage.stageId}:${rule.syntaxTag}`);
        }
      }
    }
    expect(missingTags).toEqual([]);
  });

  it('produces live ruleResults and non-empty checklist labels that flip cleanly as rules pass', () => {
    const stage = getStageById('1-3')!;
    const mission = stage.steps.find((s) => s.type === 'mission')!;
    if (mission.type !== 'mission') throw new Error('expected mission');

    for (const rule of mission.rules) {
      expect(getRuleChecklistLabel(rule).trim().length).toBeGreaterThan(0);
    }

    const emptyRes = gradeMarkdown('', mission.rules);
    expect(emptyRes.ruleResults).toHaveLength(mission.rules.length);
    expect(emptyRes.ruleResults.every((r) => !r.passed && r.label.length > 0)).toBe(true);

    const passRes = gradeMarkdown(mission.targetPreviewMarkdown, mission.rules, mission.lintRules ?? [], 0);
    expect(passRes.ruleResults).toHaveLength(mission.rules.length);
    expect(passRes.ruleResults.every((r) => r.passed)).toBe(true);
  });

  it('preserves Korean GFM footnote IDs (%-encoded) with matching href, id, and data-footnote-ref', () => {
    const html = renderMarkdownToHtml('본문 각주[^참고]\n\n[^참고]: 한글 각주 설명입니다.');
    const encoded = encodeURIComponent('참고').toLowerCase();
    expect(html).toContain('data-footnote-ref');
    expect(html.toLowerCase()).toContain(`href="#user-content-fn-${encoded}"`);
    expect(html.toLowerCase()).toContain(`id="user-content-fn-${encoded}"`);
  });

  it('enforces strict uppercase GitHub Alert tags (> [!TIP] vs lowercase > [!tip])', () => {
    const upperHtml = renderMarkdownToHtml('> [!TIP]\n> 대문자 알림입니다.');
    expect(upperHtml).toContain('md-alert-tip');

    const lowerHtml = renderMarkdownToHtml('> [!tip]\n> 소문자는 일반 인용으로 남습니다.');
    expect(lowerHtml).not.toContain('md-alert-tip');
  });

  it('renders Alerts, curated code highlighting, and footnotes cleanly on fast-path & cached calls', () => {
    const sample = '# 제목\n\n> [!NOTE]\n> 안내 메시지\n\n```js\nconst x = 42;\n```\n\n각주[^1]\n\n[^1]: 설명';
    const html1 = renderMarkdownToHtml(sample);
    const html2 = renderMarkdownToHtml(sample);
    expect(html1).toBe(html2);
    expect(html1).toContain('md-alert-note');
    expect(html1).toContain('hljs-keyword');
    expect(html1).toContain('id="user-content-fn-1"');
  });

  it('keeps lightweight STAGE_SUMMARIES and TOTAL_STAGE_COUNT 100% synced with ALL_STAGES', () => {
    expect(TOTAL_STAGE_COUNT).toBe(ALL_STAGES.length);
    expect(Object.keys(STAGE_SUMMARIES)).toHaveLength(ALL_STAGES.length);

    for (const stage of ALL_STAGES) {
      const summary = STAGE_SUMMARIES[stage.stageId];
      expect(summary, `Missing STAGE_SUMMARIES entry for ${stage.stageId}`).toBeDefined();
      expect(summary?.stageId).toBe(stage.stageId);
      expect(summary?.chapterId).toBe(stage.chapterId);
      expect(summary?.title).toBe(stage.title);
      expect(summary?.subtitle).toBe(stage.subtitle);
      expect(summary?.isBoss).toBe(stage.isBoss);
    }
  });

  it('formats inline markdown cleanly without breaking nested backticks or math asterisks', () => {
    const wrapHtml = (input: string) =>
      renderToStaticMarkup(createElement(Fragment, null, renderInlineMarkdownText(input)));

    const sharpHtml = wrapHtml('**샵(`#`)**');
    expect(sharpHtml).toContain('<strong');
    expect(sharpHtml).toContain('<code');
    expect(sharpHtml).toContain('>#<');

    const backtickHtml = wrapHtml('**백틱(`` ` ``)**');
    expect(backtickHtml).toContain('<strong');
    expect(backtickHtml).toContain('>`<');

    const fenceHtml = wrapHtml('코드블록 `` ```js `` 시작');
    expect(fenceHtml).toContain('>```js<');

    const boldItalicHtml = wrapHtml('***매우 중요***');
    expect(boldItalicHtml).toContain('<strong');
    expect(boldItalicHtml).toContain('italic');
    expect(boldItalicHtml).toContain('매우 중요');

    const strikeHtml = wrapHtml('~~삭제된 문구~~');
    expect(strikeHtml).toContain('<del');

    const mathHtml = wrapHtml('2 * 3 * 4');
    expect(mathHtml).not.toContain('<em>');
    expect(mathHtml).toBe('2 * 3 * 4');
  });
});
