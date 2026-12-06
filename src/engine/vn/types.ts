import type { GradingRule, LintRuleName } from '@/engine/markdown/grader';
import { assetPath } from '@/lib/assetPath';

export type CharacterId = 'luna' | 'kain' | 'pico' | 'sera' | 'narrator';
export type Expression =
  | 'default'
  | 'happy'
  | 'surprised'
  | 'thinking'
  | 'celebrate'
  | 'serious'
  | 'confident'
  | 'encouraging'
  | 'excited'
  | 'curious'
  | 'flustered'
  | 'proud'
  | 'amazed'
  | 'relieved';

export const ALL_ACTIONS = [
  'none',
  'enter-left',
  'enter-right',
  'nod',
  'jump',
  'shake',
  'lean-in',
  'step-back',
  'wave',
  'cheer',
  'ponder',
  'present',
  'bow',
  'gasp',
  'double-hop',
  'sigh',
  'point',
  'flustered',
  'proud-puff',
  'sway',
  'spotlight',
] as const;

export type ActionType = (typeof ALL_ACTIONS)[number];

export type BackgroundId = 'academy-gate' | 'magic-library' | 'guild-workshop' | 'grand-hall';

export interface ExpressionMeta {
  tag: string;
  labelKo: string;
  glowColor: string;
  accentHex: string;
}

export const EXPRESSION_META: Record<Expression, ExpressionMeta> = {
  default: { tag: '차분함', labelKo: '차분함', glowColor: 'rgba(56, 189, 248, 0.25)', accentHex: '#7DD3FC' },
  happy: { tag: '미소', labelKo: '미소', glowColor: 'rgba(232, 197, 107, 0.34)', accentHex: '#F3D37A' },
  surprised: { tag: '놀람', labelKo: '놀람', glowColor: 'rgba(244, 63, 94, 0.36)', accentHex: '#FDA4AF' },
  thinking: { tag: '고민', labelKo: '고민', glowColor: 'rgba(56, 189, 248, 0.34)', accentHex: '#38BDF8' },
  celebrate: { tag: '환호', labelKo: '환호', glowColor: 'rgba(232, 197, 107, 0.42)', accentHex: '#FDE68A' },
  serious: { tag: '진지함', labelKo: '진지함', glowColor: 'rgba(244, 63, 94, 0.3)', accentHex: '#FB7185' },
  confident: { tag: '자신감', labelKo: '자신감', glowColor: 'rgba(45, 212, 191, 0.34)', accentHex: '#5EEAD4' },
  encouraging: { tag: '격려', labelKo: '격려', glowColor: 'rgba(129, 140, 248, 0.34)', accentHex: '#A5B4FC' },
  excited: { tag: '신남', labelKo: '신남', glowColor: 'rgba(251, 191, 36, 0.42)', accentHex: '#FBBF24' },
  curious: { tag: '호기심', labelKo: '호기심', glowColor: 'rgba(56, 189, 248, 0.38)', accentHex: '#67E8F9' },
  flustered: { tag: '당황', labelKo: '당황', glowColor: 'rgba(125, 211, 252, 0.36)', accentHex: '#93C5FD' },
  proud: { tag: '뿌듯', labelKo: '뿌듯', glowColor: 'rgba(250, 204, 21, 0.40)', accentHex: '#FACC15' },
  amazed: { tag: '감탄', labelKo: '감탄', glowColor: 'rgba(249, 115, 22, 0.38)', accentHex: '#FDBA74' },
  relieved: { tag: '안도', labelKo: '안도', glowColor: 'rgba(52, 211, 153, 0.34)', accentHex: '#6EE7B7' },
};

export interface CharacterMeta {
  id: CharacterId;
  name: string;
  codeName: string;
  role: string;
  image?: string;
  portraits?: Record<Expression, string>;
  accentColor: string;
}

export const CHARACTERS: Record<CharacterId, CharacterMeta> = {
  luna: {
    id: 'luna',
    name: '루나 (Luna)',
    codeName: 'LUNA',
    role: '수석 기록관 · 기초 아키텍처',
    image: '/assets/chars/luna-default.webp',
    portraits: {
      default: '/assets/chars/luna-default.webp',
      happy: '/assets/chars/luna-happy.webp',
      surprised: '/assets/chars/luna-surprised.webp',
      thinking: '/assets/chars/luna-thinking.webp',
      celebrate: '/assets/chars/luna-happy.webp',
      serious: '/assets/chars/luna-serious.webp',
      confident: '/assets/chars/luna-serious.webp',
      encouraging: '/assets/chars/luna-happy.webp',
      excited: '/assets/chars/luna-happy.webp',
      curious: '/assets/chars/luna-thinking.webp',
      flustered: '/assets/chars/luna-surprised.webp',
      proud: '/assets/chars/luna-happy.webp',
      amazed: '/assets/chars/luna-surprised.webp',
      relieved: '/assets/chars/luna-default.webp',
    },
    accentColor: '#0891B2',
  },
  kain: {
    id: 'kain',
    name: '마스터 케인 (Master Kain)',
    codeName: 'KAIN',
    role: '스크립트 길드 마스터',
    image: '/assets/chars/kain-default.webp',
    portraits: {
      default: '/assets/chars/kain-default.webp',
      happy: '/assets/chars/kain-happy.webp',
      surprised: '/assets/chars/kain-serious.webp',
      thinking: '/assets/chars/kain-thinking.webp',
      celebrate: '/assets/chars/kain-happy.webp',
      serious: '/assets/chars/kain-serious.webp',
      confident: '/assets/chars/kain-confident.webp',
      encouraging: '/assets/chars/kain-confident.webp',
      excited: '/assets/chars/kain-happy.webp',
      curious: '/assets/chars/kain-thinking.webp',
      flustered: '/assets/chars/kain-thinking.webp',
      proud: '/assets/chars/kain-happy.webp',
      amazed: '/assets/chars/kain-serious.webp',
      relieved: '/assets/chars/kain-default.webp',
    },
    accentColor: '#CA8A04',
  },
  pico: {
    id: 'pico',
    name: '피코 (Pico)',
    codeName: 'PICO',
    role: '견습 기록관 · 구문 검증 파트너',
    image: '/assets/chars/pico-default.webp',
    portraits: {
      default: '/assets/chars/pico-default.webp',
      happy: '/assets/chars/pico-happy.webp',
      surprised: '/assets/chars/pico-surprised.webp',
      thinking: '/assets/chars/pico-thinking.webp',
      celebrate: '/assets/chars/pico-happy.webp',
      serious: '/assets/chars/pico-thinking.webp',
      confident: '/assets/chars/pico-happy.webp',
      encouraging: '/assets/chars/pico-happy.webp',
      excited: '/assets/chars/pico-happy.webp',
      curious: '/assets/chars/pico-thinking.webp',
      flustered: '/assets/chars/pico-surprised.webp',
      proud: '/assets/chars/pico-happy.webp',
      amazed: '/assets/chars/pico-surprised.webp',
      relieved: '/assets/chars/pico-default.webp',
    },
    accentColor: '#EA580C',
  },
  sera: {
    id: 'sera',
    name: '세라 (Sera)',
    codeName: 'SERA',
    role: '실무 의뢰 총괄 전략가',
    image: '/assets/chars/sera-default.webp',
    portraits: {
      default: '/assets/chars/sera-default.webp',
      happy: '/assets/chars/sera-default.webp',
      surprised: '/assets/chars/sera-default.webp',
      thinking: '/assets/chars/sera-default.webp',
      celebrate: '/assets/chars/sera-default.webp',
      serious: '/assets/chars/sera-default.webp',
      confident: '/assets/chars/sera-default.webp',
      encouraging: '/assets/chars/sera-default.webp',
      excited: '/assets/chars/sera-default.webp',
      curious: '/assets/chars/sera-default.webp',
      flustered: '/assets/chars/sera-default.webp',
      proud: '/assets/chars/sera-default.webp',
      amazed: '/assets/chars/sera-default.webp',
      relieved: '/assets/chars/sera-default.webp',
    },
    accentColor: '#0F766E',
  },
  narrator: {
    id: 'narrator',
    name: '아카데미 연대기',
    codeName: 'SYSTEM',
    role: '기록 해설',
    accentColor: '#334155',
  },
};

export function getCharacterPortrait(
  id: CharacterId,
  expression: Expression = 'default'
): string | undefined {
  const char = CHARACTERS[id];
  const raw = char.portraits?.[expression] ?? char.image;
  return raw ? assetPath(raw) : undefined;
}

export const BACKGROUNDS: Record<BackgroundId, { title: string; sectorCode: string; image: string }> = {
  'academy-gate': {
    title: '아르카나 서기관 아카데미 정문',
    sectorCode: '제1구역 · 아카데미 정문',
    image: assetPath('/assets/bg/academy-gate.webp'),
  },
  'magic-library': {
    title: '왕립 고문헌 대도서관',
    sectorCode: '제2구역 · 왕립 대도서관',
    image: assetPath('/assets/bg/magic-library.webp'),
  },
  'guild-workshop': {
    title: '길드 편찬 공방',
    sectorCode: '제3구역 · 편찬 공방',
    image: assetPath('/assets/bg/guild-workshop.webp'),
  },
  'grand-hall': {
    title: '스크립트 길드 대강당',
    sectorCode: '제4구역 · 대강당',
    image: assetPath('/assets/bg/grand-hall.webp'),
  },
};

export type StageStep =
  | {
      id: string;
      type: 'dialogue';
      speaker: CharacterId;
      expression?: Expression;
      action?: ActionType;
      listenerExpression?: Expression;
      listenerAction?: ActionType;
      background?: BackgroundId;
      cast?: { left?: CharacterId; right?: CharacterId };
      text: string;
      fastModeText?: string;
    }
  | {
      id: string;
      type: 'choice';
      speaker: CharacterId;
      background?: BackgroundId;
      cast?: { left?: CharacterId; right?: CharacterId };
      prompt: string;
      options: Array<{
        id: string;
        label: string;
        isCorrect: boolean;
        reactionText: string;
        reactionExpression: Expression;
        reactionAction?: ActionType;
        listenerExpression?: Expression;
        listenerAction?: ActionType;
      }>;
    }
  | {
      id: string;
      type: 'mission';
      title: string;
      instruction: string;
      starterCode: string;
      targetPreviewMarkdown: string;
      allowedToolbarKeys: string[];
      hints: [string, string, string];
      rules: GradingRule[];
      lintRules?: LintRuleName[];
      xpReward: number;
    }
  | {
      id: string;
      type: 'reward';
      unlockedRuneId: string;
      summaryMessage: string;
    };

export interface StageScript {
  stageId: string;
  chapterId: number;
  title: string;
  subtitle: string;
  isBoss: boolean;
  background: BackgroundId;
  steps: StageStep[];
}

export interface ChapterMeta {
  chapterId: number;
  title: string;
  levelLabel: string;
  description: string;
  background: BackgroundId;
  themeColor: string;
  stageIds: string[];
}
