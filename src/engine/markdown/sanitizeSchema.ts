import { defaultSchema } from 'rehype-sanitize';
import type { Options as SanitizeSchema } from 'rehype-sanitize';

export const markdownSanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  // remark-rehype already prefixes footnote IDs/hrefs with 'user-content-'.
  // Setting clobberPrefix to '' prevents double 'user-content-user-content-' IDs,
  // and removing global '*' id prevents arbitrary ID injection on non-footnote nodes.
  clobberPrefix: '',
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    'details',
    'summary',
    'mark',
    'kbd',
    'input',
    'span',
    'div',
    'section',
  ],
  attributes: {
    ...defaultSchema.attributes,
    input: [
      ['type', 'checkbox'],
      ['checked', true],
      ['disabled', true],
    ],
    details: [['open', true]],
    a: [
      ['id', /^user-content-fnref-[\w%-]+$/],
      ['className', 'data-footnote-backref'],
      'dataFootnoteRef',
      'dataFootnoteBackref',
      'ariaDescribedBy',
      'ariaLabel',
      'href',
      'title',
      'target',
      'rel',
    ],
    img: ['src', 'alt', 'title', 'width', 'height'],
    ul: [['className', 'contains-task-list']],
    li: [
      ['className', 'task-list-item'],
      ['id', /^user-content-fn-[\w%-]+$/],
    ],
    blockquote: [
      ['className', /^md-alert(-[a-z]+)?$/],
      'dataAlertType',
    ],
    h2: [['className', 'sr-only'], ['id', 'footnote-label']],
    pre: [['className', 'hljs']],
    code: [['className', /^(language-[\w-]+|hljs)$/]],
    span: [['className', /^(fm-pill|hljs-[\w-]+)$/]],
    div: [['className', /^(md-alert-title|md-frontmatter-card|fm-title|fm-pills)$/]],
    section: [['className', 'footnotes'], 'dataFootnotes'],
    th: ['align'],
    td: ['align'],
  },
  protocols: {
    href: ['http', 'https', 'mailto'],
    src: ['http', 'https'],
  },
};
