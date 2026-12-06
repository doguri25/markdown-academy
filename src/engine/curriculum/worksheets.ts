export interface WorksheetBlankQuestion {
  id: string;
  prompt: string;
  codeTemplate: string; // Use ____ for blanks
  answer: string;
  explanation: string;
}

export interface ChapterStudySheet {
  chapterId: number;
  title: string;
  summaryPoints: Array<{
    label: string;
    syntax: string;
    description: string;
  }>;
  worksheetQuestions: WorksheetBlankQuestion[];
}

export interface MistakeQuizTemplate {
  syntaxTag: string;
  title: string;
  wrongExample: string;
  correctExample: string;
  ruleTip: string;
  quizPrompt: string;
  quizAnswer: string;
}

export const CHAPTER_STUDY_SHEETS: ChapterStudySheet[] = [
  {
    chapterId: 0,
    title: 'Prologue. 서기관 오리엔테이션 (튜토리얼)',
    summaryPoints: [
      { label: '마크다운 기본 원리', syntax: '일반 텍스트 + 기호(#, **)', description: '왼쪽 원고에 기호를 입력하면 오른쪽 실시간 결과로 바로 변환됩니다' },
      { label: '첫 대제목(#)', syntax: '# 나의 첫 기록', description: '문장 맨 앞에 # + 스페이스 1칸을 붙여 큰 제목으로 변신!' },
      { label: '핵심 단어 강조', syntax: '**강조할 단어**', description: '단어 양옆을 별표 2개(**)로 감싸 굵게 표현' },
    ],
    worksheetQuestions: [
      {
        id: 'w0-1',
        prompt: '문장 맨 앞에 큰 대제목을 만드는 기호를 채우세요. (공백 포함)',
        codeTemplate: '____ 오늘의 기록 시작',
        answer: '# ',
        explanation: '1단계 대제목은 `#` 뒤에 공백 한 칸(`# `)을 붙여 만듭니다.',
      },
      {
        id: 'w0-2',
        prompt: '"핵심"이라는 단어를 굵게 강조해 보세요.',
        codeTemplate: '마크다운의 ____핵심____ 원리',
        answer: '** / **',
        explanation: '단어 앞뒤에 `**`를 붙여 `**핵심**`으로 적습니다.',
      },
    ],
  },
  {
    chapterId: 1,
    title: 'Chapter 1. 입학 서판: 기초 문법 (입문)',
    summaryPoints: [
      { label: '대제목 ~ 소제목', syntax: '# 제목 / ## 소제목 / ### 작은제목', description: '# 뒤에 반드시 공백 1칸! (1~6단계)' },
      { label: '굵게 / 기울임', syntax: '**굵게** / *기울임* / ***둘다***', description: '별표(*) 1, 2, 3개로 감싸 강조' },
      { label: '취소선', syntax: '~~취소할 글~~', description: '물결표(~) 2개씩 양옆 감싸기' },
      { label: '문단 & 구분선', syntax: '빈 줄(Enter 2번) / ---', description: '구분선 위아래엔 빈 줄 두기 권장' },
    ],
    worksheetQuestions: [
      {
        id: 'w1-1',
        prompt: '가장 큰 1단계 대제목 "나의 아카이브 노트"를 만드세요.',
        codeTemplate: '____ 나의 아카이브 노트',
        answer: '#',
        explanation: '1단계 제목은 `#` 1개 뒤에 띄어쓰기를 넣습니다.',
      },
      {
        id: 'w1-2',
        prompt: '단어 "핵심"을 굵은 글씨로 강조하세요.',
        codeTemplate: '____핵심____',
        answer: '** / **',
        explanation: '굵은 글씨는 `**핵심**`처럼 별표 2개로 감쌉니다.',
      },
      {
        id: 'w1-3',
        prompt: '장면을 가르는 가로 구분선을 넣으세요.',
        codeTemplate: '____',
        answer: '---',
        explanation: '하이픈 3개(`---`)를 단독 줄에 적으면 수평 구분선이 됩니다.',
      },
    ],
  },
  {
    chapterId: 2,
    title: 'Chapter 2. 왕립 서고: 목록과 인용 (기초)',
    summaryPoints: [
      { label: '순서 없는 목록', syntax: '- 항목 1', description: '-, *, + 뒤에 공백 1칸 (일관된 기호 유지)' },
      { label: '순서 있는 목록', syntax: '1. 첫 번째', description: '숫자 + 마침표 + 공백 1칸' },
      { label: '중첩 목록', syntax: '  - 하위 항목', description: '앞에 스페이스 2칸(또는 4칸) 들여쓰기' },
      { label: '인용 & 이스케이프', syntax: '> 인용 / \\*기호\\*', description: '> 는 인용 상자, \\ 는 문법 해제 방패' },
    ],
    worksheetQuestions: [
      {
        id: 'w2-1',
        prompt: '순서 없는 목록 아래에 2칸 들여쓴 하위 항목 "이슬초"를 넣으세요.',
        codeTemplate: '- 치유 약초\n____ - 이슬초',
        answer: '  (스페이스 2칸)',
        explanation: '들여쓰기를 하면 상위 항목 안으로 쏙 들어갑니다.',
      },
      {
        id: 'w2-2',
        prompt: '명언을 인용구 상자로 만드세요.',
        codeTemplate: '____ 아는 것이 힘이다.',
        answer: '>',
        explanation: '`>` 뒤에 한 칸 띄고 문장을 적습니다.',
      },
      {
        id: 'w2-3',
        prompt: '별표(*)가 기울임으로 변하지 않고 문자 그대로 보이게 하세요.',
        codeTemplate: '____*주의사항____*',
        answer: '\\ / \\',
        explanation: '기호 앞에 역슬래시(`\\`)를 붙이면 이스케이프됩니다.',
      },
    ],
  },
  {
    chapterId: 3,
    title: 'Chapter 3. 기록의 연결: 링크·도판·코드 (초중급)',
    summaryPoints: [
      { label: '인라인 링크', syntax: '[표시 이름](https://주소)', description: '"여기" 대신 목적지가 드러나는 이름 쓰기' },
      { label: '이미지 소환', syntax: '![대체 텍스트](이미지URL)', description: '링크 앞 느낌표(!) + alt 설명 필수' },
      { label: '인라인 코드', syntax: '`npm install`', description: '문장 속 짧은 명령어는 백틱 1개로 감싸기' },
      { label: '펜스 코드블록', syntax: '```js ... ```', description: '백틱 3개 뒤에 언어 이름을 적어 색상 강조' },
    ],
    worksheetQuestions: [
      {
        id: 'w3-1',
        prompt: '"공식 문서"를 클릭하면 이동하는 링크를 완성하세요.',
        codeTemplate: '____공식 문서____(https://commonmark.org)',
        answer: '[ / ]',
        explanation: '표시 이름은 `[ ]`, 주소는 `( )` 안에 적습니다.',
      },
      {
        id: 'w3-2',
        prompt: '이미지로 인식되게 맨 앞에 기호를 채우세요.',
        codeTemplate: '____[아카데미 로고](logo.png)',
        answer: '!',
        explanation: '이미지 문법은 링크 앞에 느낌표(`!`)가 붙습니다.',
      },
      {
        id: 'w3-3',
        prompt: 'Python 코드블록 시작 줄을 완성하세요.',
        codeTemplate: '____python',
        answer: '```',
        explanation: '백틱 3개(` ``` `) 뒤에 언어 이름을 적습니다.',
      },
    ],
  },
  {
    chapterId: 4,
    title: 'Chapter 4. 항해 장부: GFM 확장 규격 (중급)',
    summaryPoints: [
      { label: '표 헤더 구분선', syntax: '| --- | --- |', description: '제목 행 바로 아래 필수 구분 행' },
      { label: '표 열 정렬', syntax: ':--- / :---: / ---:', description: '왼쪽 / 가운데 / 오른쪽 정렬 지정' },
      { label: '체크리스트', syntax: '- [ ] 미완 / - [x] 완료', description: '대괄호 안 공백 또는 소문자 x' },
      { label: '각주', syntax: '본문[^1] ... [^1]: 주석', description: '본문 표식과 하단 설명 연결' },
    ],
    worksheetQuestions: [
      {
        id: 'w4-1',
        prompt: '표의 첫 번째 열은 왼쪽, 두 번째 열은 오른쪽으로 정렬하세요.',
        codeTemplate: '| 항목 | 금액 |\n| ____ | ____ |',
        answer: ':--- / ---:',
        explanation: '콜론(`:`) 위치가 정렬 방향을 결정합니다.',
      },
      {
        id: 'w4-2',
        prompt: '완료된 할 일 체크박스를 만드세요.',
        codeTemplate: '- [____] 챕터 4 복습하기',
        answer: 'x',
        explanation: '`- [x]`는 체크된 박스, `- [ ]`는 빈 박스입니다.',
      },
    ],
  },
  {
    chapterId: 5,
    title: 'Chapter 5. 아키텍트 규율: 고급 문법과 품질 (고급)',
    summaryPoints: [
      { label: '접기/펼치기', syntax: '<details><summary>제목</summary>...</details>', description: 'summary 아래 빈 줄 1개 권장' },
      { label: 'GitHub Alerts', syntax: '> [!NOTE] / [!TIP] / [!WARNING]', description: '5가지 표준 강조 콜아웃 박스' },
      { label: 'YAML Frontmatter', syntax: '--- title: ... ---', description: '문서 1행에 메타데이터 정의' },
      { label: '린팅 & 접근성', syntax: 'H1→H2 순차 / alt 필수 / 명확한 링크명', description: '기계와 사람 모두를 위한 품질 표준' },
    ],
    worksheetQuestions: [
      {
        id: 'w5-1',
        prompt: '경고 콜아웃 박스를 시작하는 첫 줄을 채우세요.',
        codeTemplate: '> [____]',
        answer: '!WARNING',
        explanation: '느낌표와 대문자 키워드 `[!WARNING]`을 사용합니다.',
      },
      {
        id: 'w5-2',
        prompt: '접기/펼치기 제목 태그 이름을 채우세요.',
        codeTemplate: '<details><____>정답 보기</____></details>',
        answer: 'summary',
        explanation: '`<summary>` 태그가 항상 보이는 제목 버튼이 됩니다.',
      },
    ],
  },
  {
    chapterId: 6,
    title: 'Chapter 6. 실전 길드 의뢰: 프로페셔널 실무',
    summaryPoints: [
      { label: 'README.md 구조', syntax: '제목 → 소개 → 주요기능 → 설치법(bash)', description: '누구나 바로 실행해 볼 수 있는 프로젝트 대문' },
      { label: 'PR Diff 코드블록', syntax: '```diff  (- 삭제 / + 추가)', description: '코드 변경 전후를 색상으로 비교 표시' },
      { label: '실무 회의록', syntax: '안건 + 결정사항 + - [ ] 액션아이템', description: '담당자와 할 일을 놓치지 않는 구조' },
    ],
    worksheetQuestions: [
      {
        id: 'w6-1',
        prompt: '코드 변경점을 빨강/초록으로 비교하는 코드블록 언어 이름을 적으세요.',
        codeTemplate: '```____\n- old()\n+ new()\n```',
        answer: 'diff',
        explanation: '`diff` 언어 블록은 `-` 줄과 `+` 줄을 직관적으로 비교해 줍니다.',
      },
    ],
  },
];

export const MISTAKE_QUIZ_BANK: Record<string, MistakeQuizTemplate> = {
  heading_space: {
    syntaxTag: 'heading_space',
    title: '제목(#) 뒤 공백 누락',
    wrongExample: '#아카데미 일지',
    correctExample: '# 아카데미 일지',
    ruleTip: '`#` 기호 바로 뒤에 반드시 스페이스 1칸을 넣어야 제목으로 인식됩니다.',
    quizPrompt: '오류 수정: `##오늘의목표`를 올바른 2단계 제목으로 고쳐 쓰세요.',
    quizAnswer: '## 오늘의목표',
  },
  heading_h1: {
    syntaxTag: 'heading_h1',
    title: '1단계 대제목(#) 작성',
    wrongExample: '대제목 텍스트',
    correctExample: '# 대제목 텍스트',
    ruleTip: '문서의 가장 큰 대표 제목은 `# `으로 시작합니다.',
    quizPrompt: '빈칸 채우기: `____ 나의 포트폴리오`',
    quizAnswer: '# 나의 포트폴리오',
  },
  heading_h2: {
    syntaxTag: 'heading_h2',
    title: '2단계 중제목(##) 계층',
    wrongExample: '### 바로 3단계로 건너뛰기',
    correctExample: '## 순서대로 2단계 쓰기',
    ruleTip: 'H1(`#`) 다음에는 단계를 건너뛰지 않고 H2(`##`)를 쓰는 것이 린팅 표준입니다.',
    quizPrompt: 'H1 다음 섹션 제목으로 올바른 단계 기호는?',
    quizAnswer: '##',
  },
  table_separator: {
    syntaxTag: 'table_separator',
    title: 'GFM 표 구분선 행 누락',
    wrongExample: '| 이름 | 점수 |\n| 루나 | 100 |',
    correctExample: '| 이름 | 점수 |\n| --- | --- |\n| 루나 | 100 |',
    ruleTip: '표 헤더 아래 줄에는 반드시 `| --- | --- |` 형태의 구분선 행이 있어야 합니다.',
    quizPrompt: '3열 표의 기본 구분선 행을 작성해 보세요.',
    quizAnswer: '| --- | --- | --- |',
  },
  table_align: {
    syntaxTag: 'table_align',
    title: 'GFM 표 열 정렬 콜론(:)',
    wrongExample: '| --- | --- |',
    correctExample: '| :--- | ---: |',
    ruleTip: '왼쪽 `:---`, 가운데 `:---:`, 오른쪽 `---:` 로 정렬합니다.',
    quizPrompt: '가운데 정렬을 지정하는 표 구분선 기호는?',
    quizAnswer: ':---:',
  },
  task_list: {
    syntaxTag: 'task_list',
    title: '체크리스트 괄호 공백/x',
    wrongExample: '- [] 할 일',
    correctExample: '- [ ] 할 일  /  - [x] 완료',
    ruleTip: '미완료 `[ ]` 안에는 공백 1칸, 완료 `[x]` 안에는 소문자 `x`를 넣어야 합니다.',
    quizPrompt: '완료 표시된 체크리스트 항목을 작성해 보세요: "복습 끝"',
    quizAnswer: '- [x] 복습 끝',
  },
  alt_missing: {
    syntaxTag: 'alt_missing',
    title: '이미지 대체 텍스트(alt) 누락',
    wrongExample: '![](logo.png)',
    correctExample: '![아카데미 로고](logo.png)',
    ruleTip: '웹 접근성과 로딩 오류 대비를 위해 대괄호 `![설명]`을 절대 비우지 마세요.',
    quizPrompt: '빈칸 채우기: `![____](cat.png)` 에 적절한 설명을 채우세요.',
    quizAnswer: '![귀여운 고양이 마스코트](cat.png)',
  },
  link_inline: {
    syntaxTag: 'link_inline',
    title: '모호한 링크 이름 및 괄호 순서',
    wrongExample: '(여기)[https://example.com]',
    correctExample: '[공식 가이드](https://example.com)',
    ruleTip: '항상 `[표시 이름](URL)` 순서이며, "여기/클릭" 대신 목적지를 쓰세요.',
    quizPrompt: '"아카데미 홈"이라는 이름으로 `https://example.com` 링크를 만드세요.',
    quizAnswer: '[아카데미 홈](https://example.com)',
  },
  code_block: {
    syntaxTag: 'code_block',
    title: '코드블록 백틱과 언어 지정',
    wrongExample: '`여러 줄 코드`',
    correctExample: '```js\nconsole.log(1);\n```',
    ruleTip: '여러 줄 코드는 백틱 3개(```` ``` ````)를 위아래 별도 줄에 둡니다.',
    quizPrompt: 'TypeScript 코드블록을 여는 첫 줄은?',
    quizAnswer: '```ts',
  },
  nested_list: {
    syntaxTag: 'nested_list',
    title: '중첩 목록 들여쓰기 부족',
    wrongExample: '- 상위\n- 하위',
    correctExample: '- 상위\n  - 하위',
    ruleTip: '하위 목록은 앞에 스페이스 2칸 이상을 들여써야 중첩됩니다.',
    quizPrompt: '상위 항목 아래 하위 항목을 만들 때 앞에 몇 칸 이상 띄우나요?',
    quizAnswer: '스페이스 2칸(또는 4칸)',
  },
  paragraph_break: {
    syntaxTag: 'paragraph_break',
    title: '문단 나누기(빈 줄 Enter 2번)',
    wrongExample: '첫 번째 문단\n두 번째 문단',
    correctExample: '첫 번째 문단\n\n두 번째 문단',
    ruleTip: 'Enter를 한 번만 누르면 같은 문단으로 합쳐집니다. 문단을 나눌 땐 빈 줄 한 줄(Enter 2번)을 넣으세요.',
    quizPrompt: '마크다운에서 두 문장을 서로 다른 문단으로 나누려면 문장 사이에 무엇을 넣어야 하나요?',
    quizAnswer: '빈 줄 1줄 (Enter 2번)',
  },
  emphasis_bold: {
    syntaxTag: 'emphasis_bold',
    title: '굵은 글씨 강조 (**텍스트**)',
    wrongExample: '** 중요 **',
    correctExample: '**중요**',
    ruleTip: '별표 2개(`**`)와 단어 사이에 띄어쓰기 없이 딱 붙여 감싸야 굵게 변환됩니다.',
    quizPrompt: '"정확성" 단어를 굵게 강조해 작성해 보세요.',
    quizAnswer: '**정확성**',
  },
  emphasis_italic: {
    syntaxTag: 'emphasis_italic',
    title: '기울임 강조 (*텍스트*)',
    wrongExample: '* 기울임 *',
    correctExample: '*기울임*',
    ruleTip: '별표 1개(`*`)로 공백 없이 단어 양옆을 감싸면 기울임꼴이 됩니다.',
    quizPrompt: '"차분하게" 단어를 기울임꼴로 작성해 보세요.',
    quizAnswer: '*차분하게*',
  },
  emphasis_strike: {
    syntaxTag: 'emphasis_strike',
    title: '취소선 (~~텍스트~~)',
    wrongExample: '~초안~',
    correctExample: '~~초안~~',
    ruleTip: '취소선은 물결표(`~`) 1개가 아니라 반드시 2개(`~~`)씩 감싸야 합니다.',
    quizPrompt: '"옛 기록"에 취소선을 그어 보세요.',
    quizAnswer: '~~옛 기록~~',
  },
  thematic_break: {
    syntaxTag: 'thematic_break',
    title: '수평 구분선 (---)',
    wrongExample: '윗줄\n---',
    correctExample: '윗줄\n\n---\n\n아랫줄',
    ruleTip: '`---` 바로 윗줄에 글이 붙으면 제목으로 오인식되므로 위아래로 빈 줄을 두세요.',
    quizPrompt: '문서 장면을 나누는 하이픈 구분선 기호는?',
    quizAnswer: '---',
  },
  unordered_list: {
    syntaxTag: 'unordered_list',
    title: '순서 없는 목록과 기호 통일',
    wrongExample: '- 항목 1\n* 항목 2\n+ 항목 3',
    correctExample: '- 항목 1\n- 항목 2\n- 항목 3',
    ruleTip: '`-`, `*`, `+`를 섞으면 목록이 분리되거나 린팅 경고가 발생합니다. `- ` 하나로 통일하세요.',
    quizPrompt: '비순서 목록 2개("지도", "깃펜")를 일관된 기호로 적어 보세요.',
    quizAnswer: '- 지도\\n- 깃펜',
  },
  ordered_list: {
    syntaxTag: 'ordered_list',
    title: '순서 있는 목록 (1. 항목)',
    wrongExample: '1.첫째\n2.둘째',
    correctExample: '1. 첫째\n2. 둘째',
    ruleTip: '숫자와 마침표(`.`) 뒤에 반드시 공백 1칸을 넣어야 번호 목록으로 인식됩니다.',
    quizPrompt: '올바른 순서 목록 1번 항목을 작성해 보세요: "준비하기"',
    quizAnswer: '1. 준비하기',
  },
  blockquote: {
    syntaxTag: 'blockquote',
    title: '인용 블록 (> 문장)',
    wrongExample: '< 인용할 문장',
    correctExample: '> 인용할 문장',
    ruleTip: '오른쪽 부등호(`>`) 뒤에 공백 1칸을 두고 문장을 적습니다.',
    quizPrompt: '"기록은 남는다"를 인용구로 바꿔 보세요.',
    quizAnswer: '> 기록은 남는다',
  },
  escape_char: {
    syntaxTag: 'escape_char',
    title: '기호 보호 이스케이프 (\\)',
    wrongExample: '*별표* 그대로 출력',
    correctExample: '\\*별표\\* 그대로 출력',
    ruleTip: '기호가 문법으로 바뀌지 않게 하려면 기호 바로 앞에 역슬래시(`\\`)를 붙이세요.',
    quizPrompt: '앞뒤 `*` 기호가 기울임으로 변하지 않게 보호해 쓰세요: `*필수*`',
    quizAnswer: '\\*필수\\*',
  },
  link_reference: {
    syntaxTag: 'link_reference',
    title: '참조 링크 ([이름][id] + [id]: URL)',
    wrongExample: '[가이드](guide)',
    correctExample: '[가이드][guide]\n\n[guide]: https://example.com',
    ruleTip: '본문에서는 `[이름][식별자]`처럼 대괄호 두 쌍을 쓰고, 문서 아래쪽에 `[식별자]: URL`을 정의합니다.',
    quizPrompt: '하단에 `[doc]: https://commonmark.org`가 있을 때 "명세"에 연결할 참조 링크 형태는?',
    quizAnswer: '[명세][doc]',
  },
  link_generic: {
    syntaxTag: 'link_generic',
    title: '웹 접근성: 명확한 링크 이름',
    wrongExample: '[여기](https://example.com)',
    correctExample: '[아카데미 접근성 가이드](https://example.com)',
    ruleTip: '"여기", "클릭" 대신 링크를 누르면 어디로 이동하는지 구체적인 이름을 쓰세요.',
    quizPrompt: '`[클릭](https://example.com)`을 접근성에 맞게 고쳐 보세요.',
    quizAnswer: '[공식 표준 가이드 보기](https://example.com)',
  },
  code_inline: {
    syntaxTag: 'code_inline',
    title: '인라인 코드 (`코드`)',
    wrongExample: '터미널에서 npm install 실행',
    correctExample: '터미널에서 `npm install` 실행',
    ruleTip: '문장 속 짧은 명령어·변수명은 백틱(`) 1개씩으로 감싸 구분합니다.',
    quizPrompt: '"npm run dev"를 인라인 코드로 감싸 보세요.',
    quizAnswer: '`npm run dev`',
  },
  code_diff: {
    syntaxTag: 'code_diff',
    title: 'PR 변경 비교 코드블록 (```diff)',
    wrongExample: '```text\n- old\n+ new\n```',
    correctExample: '```diff\n- old\n+ new\n```',
    ruleTip: '코드블록 언어에 `diff`를 적고 삭제 줄 앞엔 `- `, 추가 줄 앞엔 `+ `를 붙입니다.',
    quizPrompt: '코드 변경점을 빨강/초록으로 대조할 때 여는 코드블록 언어 이름은?',
    quizAnswer: '```diff',
  },
  footnote: {
    syntaxTag: 'footnote',
    title: '각주 연결 ([^1] & [^1]: 설명)',
    wrongExample: '본문[1]\n\n[1]: 설명',
    correctExample: '본문[^1]\n\n[^1]: 설명',
    ruleTip: '각주에는 반드시 대괄호 안에 캐럿(`^`) 기호가 들어가야 합니다.',
    quizPrompt: '본문에 첫 번째 각주 표식을 넣고 하단에 주석을 연결하는 기호 한 쌍은?',
    quizAnswer: '[^1] / [^1]: 설명',
  },
  html_details: {
    syntaxTag: 'html_details',
    title: '접이식 패널 (<details><summary>)',
    wrongExample: '<details>제목\n내용</details>',
    correctExample: '<details>\n<summary>제목</summary>\n\n내용\n\n</details>',
    ruleTip: '`<summary>제목</summary>` 아래 빈 줄을 한 줄 두어야 내부 마크다운이 정상 렌더링됩니다.',
    quizPrompt: '`<details>` 안에서 클릭 가능한 제목 버튼을 만드는 태그는?',
    quizAnswer: '<summary>제목</summary>',
  },
  alert_tip: {
    syntaxTag: 'alert_tip',
    title: 'GitHub 팁 콜아웃 (> [!TIP])',
    wrongExample: '> [!tip] 도움말',
    correctExample: '> [!TIP]\n> 도움말',
    ruleTip: '인용구 첫 줄에 대문자 `[!TIP]`을 단독으로 쓰고 아랫줄부터 `> 본문`을 이어갑니다.',
    quizPrompt: 'GitHub Alerts에서 팁 콜아웃을 여는 첫 줄 문법은?',
    quizAnswer: '> [!TIP]',
  },
  alert_warning: {
    syntaxTag: 'alert_warning',
    title: 'GitHub 경고 콜아웃 (> [!WARNING])',
    wrongExample: '> [WARNING]\n> 주의',
    correctExample: '> [!WARNING]\n> 주의',
    ruleTip: '대괄호 안 키워드 맨 앞 느낌표(`!`)를 빠뜨리면 일반 인용구로만 표시됩니다.',
    quizPrompt: '느낌표를 포함해 경고 콜아웃을 여는 첫 줄을 적어 보세요.',
    quizAnswer: '> [!WARNING]',
  },
  alert_important: {
    syntaxTag: 'alert_important',
    title: 'GitHub 중요 콜아웃 (> [!IMPORTANT])',
    wrongExample: '> [!IMPORTANT]',
    correctExample: '> [!IMPORTANT]\n> 핵심 안내 문구',
    ruleTip: '`> [!IMPORTANT]` 아래에 반드시 본문(`> 문구`)이 따라와야 완전한 콜아웃이 됩니다.',
    quizPrompt: '중요(IMPORTANT) 콜아웃 블록의 첫 줄 문법은?',
    quizAnswer: '> [!IMPORTANT]',
  },
  yaml_frontmatter: {
    syntaxTag: 'yaml_frontmatter',
    title: 'YAML Frontmatter (최상단 메타데이터)',
    wrongExample: '# 제목 먼저\n\n---\ntitle: 일지\n---',
    correctExample: '---\ntitle: 일지\ndate: 2026-12-06\n---\n\n# 본문',
    ruleTip: 'Frontmatter `---` 블록은 반드시 문서의 **맨 첫 줄(1행)**에서 시작해야 인식됩니다.',
    quizPrompt: 'Frontmatter 안에 제목 속성 `title`과 작성일 `date`를 `key: value` 형식으로 적어 보세요.',
    quizAnswer: 'title: 일지 / date: 2026-12-06',
  },
};

export const DEFAULT_COMMON_MISTAKE_TAGS = [
  'heading_space',
  'table_separator',
  'task_list',
  'alt_missing',
  'link_inline',
];
