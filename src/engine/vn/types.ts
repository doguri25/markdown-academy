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
  | 'encouraging';

export type ActionType =
  | 'none'
  | 'enter-left'
  | 'enter-right'
  | 'nod'
  | 'jump'
  | 'shake'
  | 'lean-in'
  | 'step-back'
  | 'wave'
  | 'cheer'
  | 'ponder'
  | 'present';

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
