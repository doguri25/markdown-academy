import type { ChapterMeta } from '@/engine/vn/types';

export interface StageSummary {
  stageId: string;
  chapterId: number;
  title: string;
  subtitle: string;
  isBoss: boolean;
}

export const CHAPTERS: ChapterMeta[] = [
  {
    chapterId: 0,
    title: 'Prologue. 서기관 오리엔테이션',
    levelLabel: '튜토리얼',
    description: '마크다운이 처음이라면 여기서 시작해요 · 입력 화면 익히기, # 제목, **굵게**',
    background: 'academy-gate',
    themeColor: '#0284C7',
    stageIds: ['0-1', '0-2', '0-3'],
  },
  {
    chapterId: 1,
    title: 'Chapter 1. 입학 서판: 기초 문법',
    levelLabel: '입문',
    description: '마크다운 원리, 문단 구분, 제목(#), 강조(**/*), 취소선, 구분선(---)',
    background: 'academy-gate',
    themeColor: '#3730A3',
    stageIds: ['1-1', '1-2', '1-3', '1-4', '1-5'],
  },
  {
    chapterId: 2,
    title: 'Chapter 2. 왕립 서고: 목록과 인용',
    levelLabel: '기초',
    description: '비순서·순서 목록, 중첩 들여쓰기, 인용구(>), 이스케이프(\\)',
    background: 'magic-library',
    themeColor: '#1D4ED8',
    stageIds: ['2-1', '2-2', '2-3', '2-4', '2-5'],
  },
  {
    chapterId: 3,
    title: 'Chapter 3. 기록의 연결: 링크·도판·코드',
    levelLabel: '초중급',
    description: '인라인/참조 링크, 이미지 대체 텍스트(alt), 인라인 코드, 코드블록',
    background: 'guild-workshop',
    themeColor: '#0F766E',
    stageIds: ['3-1', '3-2', '3-3', '3-4', '3-5'],
  },
  {
    chapterId: 4,
    title: 'Chapter 4. 항해 장부: GFM 확장 규격',
    levelLabel: '중급',
    description: 'GFM 표(Table), 열 정렬(:---:), 체크리스트(- [x]), 각주([^1])',
    background: 'guild-workshop',
    themeColor: '#B45309',
    stageIds: ['4-1', '4-2', '4-3', '4-4', '4-5'],
  },
  {
    chapterId: 5,
    title: 'Chapter 5. 아키텍트 규율: 고급·품질',
    levelLabel: '고급',
    description: '<details> 토글, GitHub Alerts, YAML Frontmatter, 린팅, 웹 접근성',
    background: 'magic-library',
    themeColor: '#6D28D9',
    stageIds: ['5-1', '5-2', '5-3', '5-4', '5-5'],
  },
  {
    chapterId: 6,
    title: 'Chapter 6. 실전 길드 의뢰: 프로페셔널',
    levelLabel: '전문가 · 실무',
    description: '오픈소스 README.md, 회의록·PR Diff, 그랜드 아키텍트 최종 심사',
    background: 'grand-hall',
    themeColor: '#BE123C',
    stageIds: ['6-1', '6-2', '6-3'],
  },
];

export const STAGE_SUMMARIES: Record<string, StageSummary> = {
  '0-1': { stageId: '0-1', chapterId: 0, title: '마크다운이 뭔가요?', subtitle: '일반 텍스트와 실시간 미리보기 화면 익히기', isBoss: false },
  '0-2': { stageId: '0-2', chapterId: 0, title: '기호 하나로 변신: # 제목', subtitle: '샵(#)과 공백 한 칸으로 큰 제목 만들기', isBoss: false },
  '0-3': { stageId: '0-3', chapterId: 0, title: '단어에 힘주기: **굵게**', subtitle: '별표 두 개(**)로 핵심 단어 강조하기', isBoss: true },
  '1-1': { stageId: '1-1', chapterId: 1, title: '서기관의 첫 기록', subtitle: '마크다운의 원리와 문단 구분', isBoss: false },
  '1-2': { stageId: '1-2', chapterId: 1, title: '계층의 설계: 제목', subtitle: '# 부터 ###### 까지 제목 6단계', isBoss: false },
  '1-3': { stageId: '1-3', chapterId: 1, title: '문장의 강약: 강조와 취소선', subtitle: '굵게 · 기울임 · 취소선 조합', isBoss: false },
  '1-4': { stageId: '1-4', chapterId: 1, title: '장면의 경계: 수평 구분선', subtitle: '수평선 --- 으로 문서 흐름 나누기', isBoss: false },
  '1-5': { stageId: '1-5', chapterId: 1, title: '[길드 심사] 입학 자기소개서', subtitle: 'Chapter 1 종합 실전 테스트', isBoss: true },
  '2-1': { stageId: '2-1', chapterId: 2, title: '소장 목록 정리', subtitle: '순서 없는 목록 (-, *, +)', isBoss: false },
  '2-2': { stageId: '2-2', chapterId: 2, title: '절차의 기록: 순서 목록', subtitle: '순서 있는 목록 (1., 2., 3.)', isBoss: false },
  '2-3': { stageId: '2-3', chapterId: 2, title: '서고의 분류: 중첩 목록', subtitle: '들여쓰기로 계층 구조 만들기', isBoss: false },
  '2-4': { stageId: '2-4', chapterId: 2, title: '인용과 기호 보호: 이스케이프', subtitle: '>, 중첩 인용 >>, 탈출 문자 \\', isBoss: false },
  '2-5': { stageId: '2-5', chapterId: 2, title: '[길드 심사] 왕립 식물지 편찬', subtitle: 'Chapter 2 종합 실전 테스트', isBoss: true },
  '3-1': { stageId: '3-1', chapterId: 3, title: '문서의 연결: 링크', subtitle: '인라인 링크와 자동 링크', isBoss: false },
  '3-2': { stageId: '3-2', chapterId: 3, title: '정돈된 각주형 링크: 참조 링크', subtitle: '본문과 URL 주소 분리 관리', isBoss: false },
  '3-3': { stageId: '3-3', chapterId: 3, title: '도판의 삽입: 이미지와 대체 텍스트', subtitle: '![대체 텍스트](이미지 주소)', isBoss: false },
  '3-4': { stageId: '3-4', chapterId: 3, title: '기술 명세: 코드와 코드블록', subtitle: '인라인 코드 `...` 와 펜스 코드블록 ```언어', isBoss: false },
  '3-5': { stageId: '3-5', chapterId: 3, title: '[길드 심사] 아카데미 탐사 안내서', subtitle: 'Chapter 3 종합 실전 테스트', isBoss: true },
  '4-1': { stageId: '4-1', chapterId: 4, title: '항해 장부: 마크다운 표', subtitle: 'GFM 파이프(|)와 구분선(---)', isBoss: false },
  '4-2': { stageId: '4-2', chapterId: 4, title: '정밀한 정렬: 열 정렬', subtitle: '왼쪽(:---), 가운데(:---:), 오른쪽(---:)', isBoss: false },
  '4-3': { stageId: '4-3', chapterId: 4, title: '출항 점검표: 체크리스트', subtitle: 'GFM 할 일 목록 (- [ ] / - [x])', isBoss: false },
  '4-4': { stageId: '4-4', chapterId: 4, title: '문헌의 주석: 각주', subtitle: 'GFM 각주 [^1] 와 보충 설명', isBoss: false },
  '4-5': { stageId: '4-5', chapterId: 4, title: '[길드 심사] 원정대 장비·예산 장부', subtitle: 'Chapter 4 종합 실전 테스트', isBoss: true },
  '5-1': { stageId: '5-1', chapterId: 5, title: '접이식 패널: 상세 토글', subtitle: 'HTML <details>와 <summary> 혼용', isBoss: false },
  '5-2': { stageId: '5-2', chapterId: 5, title: '강조 콜아웃: GitHub Alerts', subtitle: '콜아웃 박스 [!NOTE], [!TIP], [!WARNING]', isBoss: false },
  '5-3': { stageId: '5-3', chapterId: 5, title: '문서의 메타데이터: Frontmatter', subtitle: 'YAML Frontmatter 구조화', isBoss: false },
  '5-4': { stageId: '5-4', chapterId: 5, title: '구조적 규율: 마크다운 린팅', subtitle: '일관된 기호와 제목 계층 유지', isBoss: false },
  '5-5': { stageId: '5-5', chapterId: 5, title: '[길드 심사] 모두를 위한 설계: 웹 접근성', subtitle: 'Chapter 5 종합 · 의미 있는 링크와 이미지 alt 리팩토링', isBoss: true },
  '6-1': { stageId: '6-1', chapterId: 6, title: '오픈소스 관문: README.md', subtitle: '실전 프로젝트 대문 문서 설계', isBoss: false },
  '6-2': { stageId: '6-2', chapterId: 6, title: '협업의 기술: 회의록 · PR Diff', subtitle: '체크리스트 액션아이템과 diff 코드블록', isBoss: false },
  '6-3': { stageId: '6-3', chapterId: 6, title: '[최종 심사] 그랜드 아키텍트 서판', subtitle: '모든 마크다운 문법과 품질 기준을 총동원한 최종 시험', isBoss: true },
};

export const TOTAL_STAGE_COUNT = Object.keys(STAGE_SUMMARIES).length;

export function getStageSummary(stageId: string): StageSummary | undefined {
  return STAGE_SUMMARIES[stageId];
}
