# 기술 설계 문서 (TECH SPEC): 스크립트 길드 (Script Guild) — 마크다운 마법 아카데미 *(가칭)*

> **문서 정보**
> - **관련 문서**: [PRD.md](./PRD.md)
> - **버전**: v1.0
> - **작성일**: 2026-12-06
> - **아키텍처 요약**: Next.js (App Router, TypeScript) + Tailwind CSS + Firebase (Cloud Firestore & Firebase Auth Custom Tokens) + Vercel 배포

---

## 1. 시스템 아키텍처 개요

### 1.1 전체 구성도
클라이언트(반응형 웹 + PWA)는 Next.js App Router 위에서 동작하며, 4자리 PIN 인증만 서버 Route Handler(Firebase Admin SDK)가 중계하여 **Firebase Custom Token**을 발급합니다. 인증 완료 후 모든 학습 진행도, 임시 답안, 오답 노트는 클라이언트 SDK와 Firestore 간의 실시간 동기화(`onSnapshot` + 로컬 영속 캐시)로 처리되어 지연 없는 기기 간 연동을 제공합니다.

```mermaid
flowchart TD
    User["학습자 (데스크탑 · 태블릿 · 모바일 PWA)"] --> NextClient["Next.js App Router Client (Tailwind · Framer Motion · CodeMirror 6 · Zustand)"]
    NextClient -->|"4자리 PIN 인증 / 중복확인 / 번호추천"| AuthAPI["Next.js Route Handlers (Rate Limiter · HMAC-SHA256 · Firebase Admin SDK)"]
    AuthAPI -->|"1. Custom Token 발급"| FirebaseAuth["Firebase Authentication"]
    NextClient -->|"2. signInWithCustomToken"| FirebaseAuth
    NextClient -->|"3. 실시간 읽기/쓰기 및 onSnapshot 동기화"| Firestore["Cloud Firestore (Security Rules 적용)"]
    AuthAPI -->|"PIN UID 조회 및 프로필 초기화"| Firestore
    NextClient -->|"정적 커리큘럼 · AST 채점 · A4 인쇄"| LocalEngine["클라이언트 마크다운/VN/인쇄 엔진 (unified · remark · rehype)"]
```

### 1.2 확정 기술 스택

| 영역 | 기술 선택 | 버전 / 기준 | 선정 사유 |
| :--- | :--- | :--- | :--- |
| **프레임워크** | Next.js (App Router) + TypeScript | Next.js 15+ / TS 5+ | SSR/SSG 성능, Route Handlers 기반 서버 PIN 중계, Vercel 무중단 배포 |
| **스타일링 · UI** | Tailwind CSS + Lucide Icons | Tailwind v4 (또는 v3.4+) | 대형 게임 UI 토큰화, 반응형 브레이크포인트, `@media print` 인쇄 스타일 제어 |
| **애니메이션** | Framer Motion | v11+ | 비주얼노벨 캐릭터 등장/표정 전환, 3D 버튼 프레스, 보상 모달 연출 |
| **상태 관리** | Zustand | v5+ | VN 스토리 진행 상태, 에디터 임시 상태, 전역 설정(음소거/가이드 모드) 경량 관리 |
| **마크다운 파이프라인** | unified / remark / rehype | unified v11 생태계 | CommonMark, GFM, Frontmatter, Alerts 파싱 및 **mdast 기반 AST 채점** 공유 |
| **에디터** | CodeMirror 6 | `@codemirror/view` 등 | 모바일 가상 키보드 완벽 호환, 구문 강조, 외부 대형 툴바(`EditorView.dispatch`) 제어 용이 |
| **데이터베이스 · 인증** | Firebase (Cloud Firestore + Firebase Auth) | Firebase JS SDK v11 / Admin v13 | NoSQL 실시간 `onSnapshot` 크로스 디바이스 동기화, 오프라인 캐시, Custom Token 보안 |
| **PWA** | Serwist (`@serwist/next`) | 최신 안정판 | App Router 호환 Service Worker, 오프라인 프리캐싱 및 홈 화면 설치 지원 |
| **테스트** | Vitest + Playwright | 최신 안정판 | AST 채점·보안 단위 테스트(Vitest) 및 모바일/인쇄/동기화 E2E(Playwright) |

---

## 2. 프로젝트 디렉토리 구조

```text
src/
├── app/
│   ├── layout.tsx                   # 루트 레이아웃 (폰트, 테마, PWA 메타, Audio/Sync Provider)
│   ├── page.tsx                     # 타이틀 & 대형 4자리 PIN 로그인 화면
│   ├── map/page.tsx                 # 아카데미 월드맵 (6개 챕터 및 스테이지 선택)
│   ├── play/[stageId]/page.tsx      # 비주얼노벨 + 마크다운 영창 미션 플레이 화면
│   ├── codex/page.tsx               # 룬 도감 (검색형 문법 사전)
│   ├── sandbox/page.tsx             # 자유 마크다운 연습장 (.md 내보내기 포함)
│   ├── print/
│   │   ├── page.tsx                 # 출력실 허브 (치트시트/워크시트/오답노트/수료증/핸드북 선택)
│   │   └── [type]/page.tsx          # A4 인쇄 전용 뷰 (cheatsheet, worksheet, mistakes, certificate, handbook)
│   └── api/
│       └── auth/pin/
│           ├── route.ts             # POST: PIN 로그인/신규 계정 생성 및 Custom Token 발급
│           ├── check/route.ts       # POST: PIN 사용 여부 및 최소 메타데이터(랭크/챕터) 확인
│           └── suggest/route.ts     # GET/POST: 미사용 빈 4자리 PIN 3개 추천
├── components/
│   ├── auth/                        # 대형 PIN 키패드, 중복 안내/추천 번호 모달
│   ├── game-ui/                     # 3D Push 게임 버튼, XP 바, 랭크 뱃지, 토스트
│   ├── vn/                          # 배경 무대, 캐릭터 스탠딩, 대화창, 선택지, 로그 모달
│   ├── editor/                      # CodeMirror 래퍼, 모바일 대형 기호 툴바, 프리뷰 패널, 힌트 서랍
│   └── print/                       # A4 페이지 래퍼, 치트시트/워크시트/퀴즈/수료증/핸드북 렌더러
├── engine/
│   ├── curriculum/                  # Ch.1 ~ Ch.6 정적 스테이지 데이터 및 룬 도감 정의
│   ├── markdown/
│   │   ├── pipeline.ts              # unified 렌더링 파이프라인 (XSS 살균 포함)
│   │   ├── sanitizeSchema.ts        # rehype-sanitize 화이트리스트 스키마
│   │   └── grader.ts                # AST 기반 채점기 및 린팅/접근성 검사기
│   └── vn/
│       ├── types.ts                 # StageScript, DialogueStep, MissionStep 등 타입
│       └── soundManager.ts          # Web Audio / HTMLAudio 효과음·BGM 관리자
├── lib/
│   ├── firebase/
│   │   ├── client.ts                # 클라이언트 Firebase App, Auth, Firestore (영속 캐시)
│   │   └── admin.ts                 # 서버 전용 Firebase Admin SDK 싱글톤
│   ├── security/
│   │   ├── pinHash.ts               # HMAC-SHA256 기반 PIN -> UID 파생
│   │   └── rateLimit.ts             # IP 기반 Sliding Window Rate Limiter
│   └── sync/
│       └── learnerSync.ts           # Firestore 구독(onSnapshot) 및 디바운스 저장 로직
└── stores/
    ├── useAuthStore.ts              # 현재 로그인 학습자 프로필, 랭크, 설정
    └── useGameStore.ts              # 현재 VN 스텝, 에디터 상태, 오답 히스토리 캐시
public/
├── assets/                          # 캐릭터 일러스트(WebP), 배경, 효과음(MP3/OGG)
├── icons/                           # PWA 아이콘 (192x192, 512x512, maskable)
└── manifest.json                    # PWA 매니페스트
```

---

## 3. 4자리 PIN 인증 및 보안 아키텍처

### 3.1 위협 모델 및 설계 원칙
4자리 숫자 PIN(`0000` ~ `9999`)은 경우의 수가 10,000개뿐이므로, 클라이언트가 Firestore에서 `pin` 필드로 직접 조회하도록 허용하면 악의적 사용자가 전체 데이터를 열거(Enumeration)하거나 무차별 대입(Brute-force)할 위험이 있습니다. 이를 차단하기 위해 다음 4중 방어를 적용합니다.

1. **Firestore 직접 PIN 조회 전면 차단**: Security Rules에서 비인증(`request.auth == null`) 요청을 전면 거부하고, `learners/{uid}` 문서 ID에도 4자리 PIN 평문을 쓰지 않습니다.
2. **서버 측 HMAC-SHA256 UID 파생**: Next.js 서버만 알고 있는 비밀키(`PIN_HMAC_PEPPER`)를 이용해 `uid = HMAC_SHA256(pepper, pin).slice(0, 32)`로 단방향 파생합니다. DB가 유출되어도 원본 PIN 역추적이 불가능합니다.
3. **Server-Mediated Custom Token**: 서버 Route Handler가 Rate Limit 검증 후 `firebase-admin`으로 Custom Token을 발급하고, 클라이언트는 `signInWithCustomToken()`으로 로그인합니다.
4. **IP 기반 Rate Limiting**: `/api/auth/pin*` 엔드포인트에 IP당 분당 10회(또는 10분당 30회) 제한을 두어 10,000개 전체 스캔을 사실상 불가능하게 만듭니다. (분산 서버레스 환경 대응을 위해 Upstash Redis 지원, 미설정 시 개발용 인메모리 폴백 제공)

### 3.2 PIN 로그인 · 중복 확인 · 빈 번호 추천 시퀀스

```mermaid
sequenceDiagram
    participant C as "Client (PIN Keypad)"
    participant API as "Next.js API (/api/auth/pin/*)"
    participant RL as "Rate Limiter"
    participant Admin as "Firebase Admin SDK"
    participant FS as "Cloud Firestore"

    C->>API: "POST /api/auth/pin/check { pin }"
    API->>RL: "IP 요청 횟수 검증"
    alt "제한 초과"
        RL-->>C: "429 Too Many Requests (잠시 후 재시도 안내)"
    else "통과"
        API->>API: "uid = HMAC-SHA256(PEPPER, pin)"
        API->>FS: "learners/{uid} 문서 존재 확인"
        alt "미사용 PIN"
            API-->>C: "200 { exists: false }"
            C->>API: "POST /api/auth/pin { pin, mode: 'create', nickname?, avatarId? }"
            API->>FS: "learners/{uid} 생성 (원본 pin 미저장)"
            API->>Admin: "createCustomToken(uid)"
            API-->>C: "200 { customToken, isNew: true }"
        else "기존 사용 중인 PIN"
            API-->>C: "200 { exists: true, summary: { rankLevel, lastChapter, nickname } }"
            Note over C: "사용자에게 [내 기록 이어하기] 또는 [다른 번호 / 빈 번호 추천] 모달 표시"
            opt "빈 번호 추천 요청"
                C->>API: "POST /api/auth/pin/suggest"
                API->>FS: "무작위 PIN 후보 생성 및 존재 여부 배치 조회"
                API-->>C: "200 { suggestions: ['4829', '7310', '9054'] }"
            end
            C->>API: "POST /api/auth/pin { pin, mode: 'login' }"
            API->>Admin: "createCustomToken(uid)"
            API-->>C: "200 { customToken, isNew: false }"
        end
        C->>C: "signInWithCustomToken(auth, customToken) 후 Firestore 실시간 구독 시작"
    end
```

### 3.3 Firestore Security Rules (`firestore.rules`)
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // 기본적으로 모든 접근 거부
    match /{document=**} {
      allow read, write: if false;
    }

    // 학습자 본인(uid == request.auth.uid)의 문서 및 하위 컬렉션만 허용
    match /learners/{learnerId} {
      allow read: if request.auth != null && request.auth.uid == learnerId;
      // 프로필 최초 생성은 서버 Admin SDK만 수행, 클라이언트는 허용된 필드만 업데이트
      allow update: if request.auth != null
                    && request.auth.uid == learnerId
                    && request.resource.data.keys().hasOnly([
                      'nickname', 'avatarId', 'guideMode', 'theme',
                      'xp', 'rankLevel', 'streakDays', 'lastActiveDate',
                      'lastStageId', 'unlockedChapters', 'updatedAt'
                    ])
                    && request.resource.data.xp is int
                    && request.resource.data.xp >= 0;

      match /progress/{stageId} {
        allow read, write: if request.auth != null && request.auth.uid == learnerId;
      }

      match /mistakes/{mistakeId} {
        allow read, write: if request.auth != null && request.auth.uid == learnerId;
      }

      match /drafts/{stageId} {
        allow read, write: if request.auth != null && request.auth.uid == learnerId;
      }
    }
  }
}
```

### 3.4 마크다운 렌더링 XSS 방어 (`rehype-sanitize`)
Chapter 5에서 `<details>`, `<summary>`, `<br>` 등 제한된 HTML 혼용을 가르치므로 `rehype-raw`를 사용하되, 반드시 직후에 엄격한 화이트리스트 기반 `rehype-sanitize`를 연결하여 XSS를 차단합니다.

```typescript
// src/engine/markdown/sanitizeSchema.ts
import { defaultSchema } from 'rehype-sanitize';
import type { Options as SanitizeSchema } from 'rehype-sanitize';

export const markdownSanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    'details',
    'summary',
    'mark',
    'kbd',
    'input', // GFM 체크리스트용 (<input type="checkbox" disabled>)
  ],
  attributes: {
    ...defaultSchema.attributes,
    '*': ['className', 'id'],
    input: [['type', 'checkbox'], ['checked', true], ['disabled', true]],
    details: [['open', true]],
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    code: ['className'],
    div: ['className', 'data-alert-type'], // GitHub Alerts 렌더링용
  },
  protocols: {
    href: ['http', 'https', 'mailto'], // javascript:, data: 원천 차단
    src: ['http', 'https'],
  },
};
```

---

## 4. Firebase Firestore 데이터 모델 설계

### 4.1 컬렉션 구조 및 TypeScript 스키마

```typescript
// 1. learners/{uid} — 학습자 루트 프로필
export interface LearnerProfile {
  nickname: string;                  // 기본값: "견습 서기관", 선택 수정 가능 (비식별 별명)
  avatarId: 'owl' | 'cat' | 'fox' | 'dragon';
  guideMode: 'friendly' | 'fast';    // 친절 가이드(초등) vs 빠른 실전(성인)
  theme: 'light' | 'dark';
  xp: number;                        // 누적 경험치
  rankLevel: 1 | 2 | 3 | 4 | 5 | 6;  // 6단계 서기관 랭크
  streakDays: number;
  lastActiveDate: string;            // YYYY-MM-DD
  lastStageId: string;               // 마지막 플레이 스테이지 (예: "2-3")
  unlockedChapters: number[];        // [1] ~ [1,2,3,4,5,6] (성인 자유 열람 포함)
  createdAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}

// 2. learners/{uid}/progress/{stageId} — 스테이지 클리어 기록
export interface StageProgress {
  stageId: string;                   // "1-1" .. "6-3"
  status: 'in_progress' | 'completed';
  stars: 0 | 1 | 2 | 3;              // 1: 통과, 2: 최소 힌트, 3: 노힌트 + 린팅 통과
  bestScore: number;                 // 0 ~ 100
  attempts: number;
  hintsUsed: number;
  bestSolution?: string;             // 가장 잘 통과한 마크다운 답안
  completedAt?: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}

// 3. learners/{uid}/mistakes/{syntaxTag} — 문법 태그별 누적 오답 노트
export interface MistakeRecord {
  syntaxTag: string;                 // 예: "heading_space", "table_separator", "alt_missing"
  chapterId: number;
  errorCount: number;                // 해당 문법 실수 누적 횟수 (복습 퀴즈지 우선순위 기준)
  lastWrongInput: string;            // 최근 틀렸던 사용자 입력 스니펫 (최대 500자)
  lastFeedback: string;              // 피코가 제공한 교정 피드백
  resolved: boolean;                 // 이후 3회 연속 성공 또는 복습 완료 시 true
  updatedAt: FirebaseFirestore.Timestamp;
}

// 4. learners/{uid}/drafts/{stageId} — 작성 중 자동 저장 임시 답안
export interface StageDraft {
  stageId: string;
  content: string;
  updatedAt: FirebaseFirestore.Timestamp;
}
```

### 4.2 읽기/쓰기 비용 최적화 전략
- **커리큘럼 정적 번들링**: 28개 스테이지의 비주얼노벨 대사, 미션 지시문, 채점 규칙, 치트시트/핸드북 텍스트는 DB에 저장하지 않고 TypeScript 정적 모듈(`src/engine/curriculum/`)로 번들링하여 Firestore Read 비용을 0으로 줄입니다.
- **에디터 디바운스 저장**: `drafts/{stageId}` 쓰기는 타이핑마다 호출하지 않고 **1,500ms 디바운스** + 페이지 이탈 시(`visibilitychange`)에만 동기화합니다.
- **오답 집계 문서 통합**: 오답마다 새 문서를 생성하지 않고 `mistakes/{syntaxTag}` 단위로 `increment(1)` 갱신하여 문서 수를 학습 문법 수(최대 ~30개) 이하로 유지합니다.

---

## 5. 비주얼노벨 엔진 설계

### 5.1 선언적 스테이지 스크립트 구조 (`src/engine/vn/types.ts`)
비주얼노벨 대사, 선택지 퀴즈, 마크다운 에디터 미션, 보상 연출을 하나의 순차적 스크립트 배열로 선언하여 콘텐츠 확장성을 극대화합니다.

```typescript
export type CharacterId = 'luna' | 'kain' | 'pico' | 'sera' | 'narrator';
export type Expression = 'default' | 'happy' | 'surprised' | 'thinking' | 'celebrate';

export type StageStep =
  | {
      id: string;
      type: 'dialogue';
      speaker: CharacterId;
      expression?: Expression;
      background?: string;
      text: string;
      fastModeText?: string; // '빠른 실전 모드' 선택 시 간결하게 보여줄 대체 대사
    }
  | {
      id: string;
      type: 'choice';
      speaker: CharacterId;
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
      targetPreviewMarkdown: string; // "정답 마법서 미리보기" 렌더링용
      allowedToolbarKeys: string[]; // 해당 스테이지에서 강조할 툴바 버튼
      hints: [string, string, string];
      rules: GradingRule[];          // AST 채점 규칙
      lintRules?: LintRuleName[];    // Ch.5~6 보너스/필수 린팅 규칙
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
  isBoss: boolean;
  steps: StageStep[];
}
```

### 5.2 비주얼노벨 상태 머신
```mermaid
stateDiagram-v2
    [*] --> Idle: "스테이지 로드 (Draft 및 Progress 복원)"
    Idle --> DialoguePlaying: "대사 스텝 시작"
    DialoguePlaying --> DialoguePlaying: "다음 대사 (Space / Tap)"
    DialoguePlaying --> ChoiceWaiting: "선택지 스텝 도달"
    ChoiceWaiting --> ChoiceFeedback: "옵션 선택"
    ChoiceFeedback --> DialoguePlaying: "계속 진행"
    DialoguePlaying --> MissionActive: "미션 스텝 도달 (에디터 오픈)"
    MissionActive --> Grading: "영창 실행 (제출 버튼 / Ctrl+Enter)"
    Grading --> MissionFailed: "AST 규칙 미충족"
    MissionFailed --> MissionActive: "피코 피드백 표시 및 오답 노트 저장"
    Grading --> StageCleared: "필수 규칙 모두 통과"
    StageCleared --> RewardModal: "XP · 별점 · 룬 도감 Firestore 저장"
    RewardModal --> [*]: "다음 스테이지 또는 월드맵 이동"
```

### 5.3 에셋 및 사운드 관리
- **이미지 최적화**: 캐릭터 스탠딩(4인 × 5표정 = 20종)과 배경(6종)은 모두 **WebP** 포맷으로 최적화하고, 다음 챕터/스테이지 진입 시 `<link rel="preload">` 또는 `Image()` 프리페치로 전환 지연을 제거합니다.
- **사운드 매니저 (`soundManager.ts`)**: 브라우저 Autoplay 제한을 준수하기 위해 첫 사용자 인터랙션(PIN 키패드 탭) 이후 `AudioContext`를 활성화하며, 상단 HUD의 음소거 상태(`localStorage` 영속)를 최우선으로 존중합니다.

---

## 6. 마크다운 에디터, 렌더링 파이프라인 & AST 채점 엔진

### 6.1 unified 마크다운 렌더링 파이프라인 (`src/engine/markdown/pipeline.ts`)
1. `remarkParse`: CommonMark 파싱 (`mdast` 생성)
2. `remarkGfm`: 표, 체크리스트, 취소선, 각주, 자동 링크 파싱
3. `remarkFrontmatter`: YAML Frontmatter (`---`) 블록 파싱 (Ch.5 전용 프리뷰 카드 변환)
4. `remarkGithubBlockquoteAlert`: GitHub 스타일 콜아웃(`> [!NOTE]`, `> [!WARNING]` 등) 변환
5. `remarkRehype` (`allowDangerousHtml: true`): `hast`로 변환 (`<details>` 등 수용)
6. `rehypeRaw`: 내부 HTML 노드 파싱
7. `rehypeSanitize` (`markdownSanitizeSchema`): 화이트리스트 외 모든 위험 태그/속성/프로토콜 제거
8. `rehypeHighlight` (`highlight.js`): 코드블록 구문 강조

### 6.2 CodeMirror 6 + 모바일 대형 기호 툴바
- **가상 키보드 상단 고정**: 모바일 브라우저에서 `window.visualViewport`의 `resize` 이벤트를 감지하여 툴바 컨테이너의 `bottom` 오프셋을 동적 계산, 소프트 키보드가 올라와도 항상 키보드 바로 위에 대형 기호 버튼(`52px × 48px` 이상)이 붙어 있도록 구현합니다.
- **스마트 삽입/래핑 함수**: CodeMirror `EditorView.dispatch`를 통해 커서 위치에 기호를 삽입하거나, 텍스트가 선택된 상태(`selection.from !== selection.to`)라면 앞뒤를 자동으로 감싸줍니다(예: `마법` 선택 후 `**` 탭 → `**마법**`으로 변환 및 커서 위치 조정).

### 6.3 AST 기반 채점 엔진 (`src/engine/markdown/grader.ts`)
단순 정규식 비교가 아닌 `remarkParse` + `remarkGfm` + `remarkFrontmatter`로 생성된 **mdast 트리**를 `unist-util-visit`로 순회하여 구조적으로 채점합니다.

```typescript
export type GradingRule =
  | { type: 'heading'; depth: 1 | 2 | 3 | 4 | 5 | 6; textIncludes?: string; minCount?: number; syntaxTag: string; errorHint: string }
  | { type: 'emphasis'; variant: 'strong' | 'emphasis' | 'delete'; textIncludes?: string; syntaxTag: string; errorHint: string }
  | { type: 'list'; ordered: boolean; minItems: number; nested?: boolean; taskList?: boolean; syntaxTag: string; errorHint: string }
  | { type: 'blockquote'; nested?: boolean; alertType?: 'NOTE' | 'TIP' | 'WARNING' | 'IMPORTANT' | 'CAUTION'; syntaxTag: string; errorHint: string }
  | { type: 'link'; textIncludes?: string; urlIncludes?: string; forbidGenericText?: boolean; syntaxTag: string; errorHint: string }
  | { type: 'image'; requireAlt: boolean; syntaxTag: string; errorHint: string }
  | { type: 'code'; inline?: boolean; lang?: string; syntaxTag: string; errorHint: string }
  | { type: 'table'; minRows: number; minCols: number; align?: ('left' | 'center' | 'right')[]; syntaxTag: string; errorHint: string }
  | { type: 'footnote'; minCount: number; syntaxTag: string; errorHint: string }
  | { type: 'frontmatter'; requiredKeys: string[]; syntaxTag: string; errorHint: string }
  | { type: 'htmlDetails'; requireSummary: boolean; syntaxTag: string; errorHint: string }
  | { type: 'thematicBreak'; minCount: number; syntaxTag: string; errorHint: string };

export type LintRuleName =
  | 'noHeadingSkip'          // h1 다음 바로 h3 사용 금지
  | 'consistentListMarker'   // 동일 목록 내 -, *, + 혼용 금지
  | 'requireImageAlt'        // 모든 이미지에 빈 alt="" 금지
  | 'noGenericLinkText';     // "여기", "클릭", "here" 단독 링크 텍스트 경고

export interface GradeResult {
  passed: boolean;
  score: number;             // 0 ~ 100
  stars: 0 | 1 | 2 | 3;
  failedChecks: Array<{ syntaxTag: string; errorHint: string }>;
  lintWarnings: Array<{ rule: LintRuleName; message: string }>;
}
```
- **오답 분석 UX**: 예를 들어 사용자가 `#제목`처럼 공백을 누락하면 AST에서는 `heading` 노드가 아닌 `paragraph` 노드로 파싱됩니다. 채점기는 `heading` 규칙 실패 시 원문 텍스트에서 `^#{1,6}[^\s#]` 패턴을 추가 감지해 *"기호 `#` 뒤에 꼭 띄어쓰기 한 칸을 넣어야 해요!"*라는 정밀한 피드백과 `syntaxTag: 'heading_space'`를 반환합니다.

---

## 7. A4 인쇄 및 PDF 출력 아키텍처

### 7.1 전용 인쇄 라우트 및 CSS Print Engine
모든 출력물은 `/print/[type]` (`cheatsheet`, `worksheet`, `mistakes`, `certificate`, `handbook`) 전용 라우트에서 렌더링됩니다. 화면에는 상단 제어 바(인쇄 버튼, 흑백/컬러 토글, 정답지 포함 토글)를 띄우고, `@media print` 시에는 제어 바를 숨기고 순수 A4 레이아웃만 출력합니다.

```css
/* src/app/globals.css 내 인쇄 규격 */
@page {
  size: A4 portrait;
  margin: 14mm 15mm;
}

@media print {
  body {
    background: #ffffff !important;
    color: #111827 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .no-print {
    display: none !important;
  }

  /* 잉크 절약 흑백 고대비 모드 */
  .print-grayscale {
    filter: grayscale(100%) contrast(115%);
  }

  /* 카드, 표, 코드블록, 퀴즈 문항 중간 잘림 방지 */
  .print-block {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  /* 워크시트 정답지 / 핸드북 챕터 시작 시 페이지 강제 분할 */
  .print-page-break {
    break-before: page;
    page-break-before: always;
  }
}
```

### 7.2 3종 출력물 구현 상세
1. **챕터별 요약 치트시트 & 빈칸 채우기 워크시트 (`/print/cheatsheet`, `/print/worksheet`)**:
   - 정적 커리큘럼 데이터에 포함된 `cheatSheet` 및 `worksheetItems`를 기반으로 A4 2단 그리드(코드 vs 결과 비교)를 자동 조판합니다.
   - 워크시트는 `[정답지 포함]` 상태일 때 `.print-page-break`를 통해 마지막 장에 별도 정답지를 붙여 인쇄합니다.
2. **오답 노트 & 핵심 문법 복습 퀴즈지 (`/print/mistakes`)**:
   - Firestore `learners/{uid}/mistakes` 컬렉션에서 `resolved == false` 또는 `errorCount`가 높은 상위 `syntaxTag` 5~8개를 추출합니다.
   - 각 `syntaxTag`에 매핑된 **오답 해설 카드 + 사용자 과거 오답 예시 + 2개의 복습 퀴즈(빈칸/오류 수정)**를 동적으로 조합해 개인 맞춤형 A4 시험지를 생성합니다.
3. **과정 완주 수료증 & 전체 마크다운 핸드북 (`/print/certificate`, `/print/handbook`)**:
   - **수료증**: Firestore에서 전체/파트 완주 여부를 검증한 뒤, 인쇄 페이지 내 로컬 상태(React `useState`)로만 수령인 이름을 입력받아 A4 가로/세로 수료증 프레임에 실시간 반영합니다(DB 미저장).
   - **전체 핸드북**: Ch.1~Ch.6 전체 요약, 문법 레퍼런스, 실무 템플릿, 린팅/접근성 체크리스트를 표지 + 목차 + 챕터별 페이지 브레이크로 일괄 렌더링합니다.

### 7.3 모바일 · 데스크탑 인쇄 호환성
- 모든 출력 버튼은 브라우저 네이티브 `window.print()`를 호출합니다.
- iOS Safari / Android Chrome 모바일 환경에서는 `window.print()` 호출 시 OS 기본 인쇄 미리보기("PDF로 저장" / AirPrint / 공유) 시트가 즉시 열리므로 별도의 무거운 서버 측 Puppeteer/PDF 렌더링 비용 없이 빠르고 선명한 벡터 텍스트 PDF를 생성할 수 있습니다. (단, 인앱 브라우저에서 `window.print()`가 제한될 경우를 대비해 "외부 브라우저로 열기" 안내 배너 제공)

---

## 8. PWA, 오프라인 동기화 & 성능 최적화

1. **PWA 설정 (`Serwist`)**:
   - App Shell, 폰트, 캐릭터 WebP 에셋, 정적 커리큘럼 번들을 프리캐시하여 두 번째 방문부터 즉각 실행됩니다.
   - `manifest.json`에 `display: "standalone"`, `orientation: "any"`, 큼직한 앱 아이콘을 정의해 태블릿/모바일에서 네이티브 게임처럼 전체 화면으로 실행됩니다.
2. **Firestore 오프라인 영속 캐시**:
   ```typescript
   // src/lib/firebase/client.ts
   import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

   export const db = initializeFirestore(app, {
     localCache: persistentLocalCache({
       tabManager: persistentMultipleTabManager(),
     }),
   });
   ```
   - 일시적 네트워크 단절 시에도 스테이지 클리어와 임시 답안이 로컬 IndexedDB에 안전하게 기록되고, 온라인 복귀 시 자동 병합됩니다.
3. **번들 크기 및 렌더링 최적화**:
   - `CodeMirror 6`, `highlight.js` 언어 팩, `/print/*` 컴포넌트는 `next/dynamic`으로 지연 로딩하여 첫 화면(PIN 키패드)의 LCP를 2.0초 이내로 유지합니다.

---

## 9. API 명세 (PIN 인증 중계)

### 9.1 `POST /api/auth/pin/check`
입력된 4자리 PIN의 사용 여부와 중복 안내용 최소 비식별 요약만 반환합니다.
- **Request**: `{ "pin": "4821" }` (정규식 `^\d{4}$` 검증)
- **Response (200 OK)**:
  - 미등록: `{ "exists": false }`
  - 기존 등록: `{ "exists": true, "summary": { "nickname": "루나팬", "avatarId": "owl", "rankLevel": 3, "lastStageId": "3-2" } }`
- **Error**: `400 INVALID_PIN` / `429 RATE_LIMITED`

### 9.2 `POST /api/auth/pin`
신규 프로필 생성 또는 기존 PIN 로그인을 처리하고 Firebase Custom Token을 발급합니다.
- **Request**:
  ```json
  {
    "pin": "4821",
    "mode": "create",
    "nickname": "도윤",
    "avatarId": "fox"
  }
  ```
  *(기존 로그인 시 `mode: "login"`)*
- **Response (200 OK)**:
  ```json
  {
    "customToken": "eyJhbGciOiJSUzI1NiIs...",
    "uid": "a9f3c2...",
    "isNew": true
  }
  ```
- **Error**: `400 INVALID_PIN` / `409 PIN_ALREADY_EXISTS` (`mode: 'create'`인데 이미 존재할 때) / `404 PIN_NOT_FOUND` (`mode: 'login'`인데 없을 때) / `429 RATE_LIMITED`

### 9.3 `POST /api/auth/pin/suggest`
중복 충돌 시 사용자가 바로 선택할 수 있도록 현재 DB에 없는 무작위 4자리 PIN 3개를 추천합니다.
- **Request**: `{}`
- **Response (200 OK)**: `{ "suggestions": ["1947", "5082", "8364"] }`
- **Error**: `429 RATE_LIMITED`

---

## 10. 테스트, 환경 변수 & 배포 전략

### 10.1 테스트 전략
| 테스트 레벨 | 도구 | 검증 대상 |
| :--- | :--- | :--- |
| **단위 테스트** | Vitest | - `grader.ts`: Ch.1~6 모든 스테이지 정답/오답 케이스 및 린팅 규칙<br>- `sanitizeSchema.ts`: `<script>`, `onerror`, `javascript:` XSS 페이로드 차단 검증<br>- `pinHash.ts` & `rateLimit.ts`: 결정론적 HMAC 파생 및 제한 초과 차단 |
| **E2E 테스트** | Playwright | - 데스크탑(1280×800) & 모바일(390×844) 반응형 레이아웃 및 기호 툴바 터치 테스트<br>- 기기 A(BrowserContext 1)에서 PIN 생성 및 미션 클리어 → 기기 B(BrowserContext 2)에서 동일 PIN 로그인 시 진행도 동기화 검증<br>- `/print/*` 라우트 렌더링 및 `@media print` 미디어 에뮬레이션 잘림 검사 |

### 10.2 환경 변수 구성 (`.env.local` / Vercel Environment Variables)
| 변수명 | 공개 여부 | 용도 |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Public | 클라이언트 Firebase SDK 초기화 |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Public | 클라이언트 Firebase Auth 도메인 |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Public | Firebase 프로젝트 ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Public | Firebase 앱 ID |
| `FIREBASE_ADMIN_PROJECT_ID` | **Server Only** | Admin SDK 프로젝트 ID |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | **Server Only** | 서비스 계정 이메일 |
| `FIREBASE_ADMIN_PRIVATE_KEY` | **Server Only** | 서비스 계정 비공개 키 (Custom Token 서명용) |
| `PIN_HMAC_PEPPER` | **Server Only** | 4자리 PIN → UID 해시 파생용 32바이트 이상 난수 시크릿 |
| `UPSTASH_REDIS_REST_URL` / `TOKEN` | **Server Only (선택)** | 프로덕션 서버리스 환경 분산 Rate Limiting 저장소 |

### 10.3 Vercel + Firebase 배포 절차
1. **Firebase 프로젝트 준비**: Authentication 활성화(Custom Token은 별도 Provider 설정 불필요, Admin SDK 서비스 계정 IAM에 *Service Account Token Creator* 권한 부여 확인), Cloud Firestore 생성 및 `firestore.rules` 배포(`firebase deploy --only firestore:rules`).
2. **Vercel 연동**: Git 저장소 연결 후 위 환경 변수 9~11종 등록 (`FIREBASE_ADMIN_PRIVATE_KEY` 줄바꿈 이스케이프 처리 주의).
3. **검증 체크리스트**: 배포 Preview URL에서 PC ↔ 모바일 실기기 4자리 PIN 크로스 로그인, 실시간 진행도 동기화, A4 인쇄/PDF 저장 정상 동작 확인 후 프로덕션 승격.

---

## 11. 구현 반영 사항 (이중 영속성 & 사운드/비주얼 구현)
- **이중 영속성 모드 (Firebase + Zero-Config Local Fallback)**:
  - `.env.local`에 Firebase Admin/Client 키가 설정되어 있으면 `Custom Token + Cloud Firestore (onSnapshot + persistentLocalCache)` 모드로 동작합니다.
  - Firebase 환경 변수가 미설정된 개발/데모 환경에서는 서버 파일 스토어(`.data/learners.json`) + 서명된 세션 토큰(`/api/learner/state`) + `BroadcastChannel` 실시간 탭 동기화로 자동 전환되어 별도 설정 없이 즉시 전체 기능(PIN 생성/중복/추천/동기화)을 체험할 수 있습니다.
- **8트랙 16마디 Web Audio 엔진 (`src/engine/vn/soundManager.ts`)**: `ConvolverNode` 스테레오 홀 리버브, `DynamicsCompressorNode`, 하프·스트링 패드·플루트·첼레스타·신스 리드·아날로그 베이스·전자 퍼커션·팀파니 보이스 및 25ms lookahead 스케줄러로 `title`, `ch1`~`ch6`, `boss` 8개 독립 16마디(A+B) 트랙을 실시간 합성합니다.
- **키네틱 캐릭터 액터 (`src/components/vn/CharacterActor.tsx`)**: 8종 표정(`EXPRESSION_META`)별 림라이트/홀로그램 오라 및 8종 동작(`ActionType`) 안무를 보더리스 투명 RGBA PNG 스프라이트에 적용합니다.
- **에셋 현황**: `public/assets/bg/`(4종 PNG) 및 `public/assets/chars/`(보더리스 투명 RGBA PNG 스탠딩 스프라이트: `luna-default.png`, `kain-default.png`, `pico-default.png`, `sera-default.png`, `sera-happy.png`)를 수록했습니다.
