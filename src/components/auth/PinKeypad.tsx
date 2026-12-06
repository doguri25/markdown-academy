'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Compass, Delete, KeyRound, RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { soundManager } from '@/engine/vn/soundManager';
import {
  checkPinClient,
  createPinAccountClient,
  loginPinAccountClient,
  suggestFreePinsClient,
} from '@/lib/firebase/clientPinAuth';
import { RANK_INFO, type AvatarId, type GuideMode } from '@/lib/types/learner';
import { useAuthStore } from '@/stores/useAuthStore';
import { GameButton } from '@/components/game-ui/GameButton';
import { CREST_META, GuildCrest } from '@/components/game-ui/GuildCrest';

interface CheckSummary {
  nickname: string;
  avatarId: AvatarId;
  rankLevel: keyof typeof RANK_INFO;
  lastStageId: string;
}

const CREST_OPTIONS: AvatarId[] = ['fox', 'owl', 'cat', 'dragon'];

export function PinKeypad() {
  const router = useRouter();
  const completeLogin = useAuthStore((s) => s.completeLogin);

  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<'none' | 'create' | 'collision'>('none');
  const [collisionSummary, setCollisionSummary] = useState<CheckSummary | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);

  const [nickname, setNickname] = useState('');
  const [avatarId, setAvatarId] = useState<AvatarId>('fox');
  const [guideMode, setGuideMode] = useState<GuideMode>('friendly');

  const submitCheck = useCallback(async (fourDigits: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await checkPinClient(fourDigits);
      if (!data.ok) {
        soundManager.playSfx('error');
        setErrorMsg('서버 연결 상태를 확인하거나 유효한 숫자 4자리를 입력해 주세요.');
        return;
      }

      if (data.exists && data.summary) {
        soundManager.playSfx('choice');
        setCollisionSummary(data.summary);
        setModalMode('collision');
      } else {
        soundManager.playSfx('hint');
        setModalMode('create');
      }
    } catch {
      soundManager.playSfx('error');
      setErrorMsg('네트워크 연결 상태를 확인해 주세요.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleDigit = useCallback(
    (d: string) => {
      if (loading || modalMode !== 'none' || pin.length >= 4) return;
      soundManager.playKeypad(Number(d));
      setErrorMsg(null);
      const next = pin + d;
      setPin(next);
      if (next.length === 4) {
        void submitCheck(next);
      }
    },
    [loading, modalMode, pin, submitCheck]
  );

  const handleBackspace = useCallback(() => {
    if (loading || modalMode !== 'none') return;
    soundManager.playSfx('click');
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  }, [loading, modalMode]);

  useEffect(() => {
    if (modalMode !== 'none') {
      router.prefetch('/map');
    }
  }, [modalMode, router]);

  const closeModal = useCallback(() => {
    setModalMode('none');
    setSuggestions([]);
    setErrorMsg(null);
    setPin('');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalMode !== 'none') {
        if (e.key === 'Escape' && !loading) {
          e.preventDefault();
          closeModal();
        }
        return;
      }
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (/^\d$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalMode, loading, handleDigit, handleBackspace, closeModal]);

  const handleCreateAccount = async () => {
    if (loading) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await createPinAccountClient({
        pin,
        nickname: nickname.trim() || undefined,
        avatarId,
        guideMode,
      });
      if (!res.ok) {
        soundManager.playSfx('error');
        setErrorMsg(
          res.code === 'ALREADY_EXISTS'
            ? '이미 사용 중인 PIN 번호입니다. 다른 번호를 선택해 주세요.'
            : res.code === 'AUTH_NOT_ENABLED'
              ? 'Firebase 콘솔에서 이메일/비밀번호 로그인을 활성화한 뒤 다시 시도해 주세요.'
              : '등록에 실패했습니다. 잠시 후 다시 시도해 주세요.'
        );
        return;
      }

      soundManager.playSfx('levelup');
      await completeLogin({
        mode: res.mode,
        uid: res.uid,
        pinHash: res.pinHash,
        profile: res.profile,
        progress: res.progress,
        mistakes: res.mistakes,
        drafts: res.drafts,
      });
      router.push('/map');
    } catch {
      soundManager.playSfx('error');
      setErrorMsg('서버와 통신하지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginExisting = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await loginPinAccountClient(pin);
      if (!res.ok) {
        soundManager.playSfx('error');
        setErrorMsg(
          res.code === 'AUTH_NOT_ENABLED'
            ? 'Firebase 콘솔에서 이메일/비밀번호 로그인을 활성화한 뒤 다시 시도해 주세요.'
            : '기록을 불러오지 못했습니다.'
        );
        return;
      }

      soundManager.playSfx('success');
      await completeLogin({
        mode: res.mode,
        uid: res.uid,
        pinHash: res.pinHash,
        profile: res.profile,
        progress: res.progress,
        mistakes: res.mistakes,
        drafts: res.drafts,
      });
      router.push('/map');
    } catch {
      soundManager.playSfx('error');
      setErrorMsg('서버와 통신하지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const fetchSuggestions = async () => {
    setSuggestLoading(true);
    setErrorMsg(null);
    soundManager.playSfx('click');
    try {
      const data = await suggestFreePinsClient();
      if (!data.ok) {
        soundManager.playSfx('error');
        setErrorMsg('빈 PIN 추천을 불러오지 못했습니다.');
        return;
      }
      if (data.suggestions) {
        setSuggestions(data.suggestions);
      }
    } catch {
      soundManager.playSfx('error');
      setErrorMsg('네트워크 연결 상태를 확인해 주세요.');
    } finally {
      setSuggestLoading(false);
    }
  };

  return (
    <div className="relative w-full max-w-md">
      <div className="card-game cyber-clip relative border-amber-300/40 bg-[#121A30]/96 p-5 text-slate-100 md:p-5">
        <div className="pointer-events-none absolute left-0 top-0 h-1 w-28 bg-amber-300" />

        <div className="mb-3 text-center">
          <div className="cyber-clip-sm mx-auto mb-1.5 inline-flex items-center gap-1.5 border border-sky-300/40 bg-[#0B1020] px-3 py-0.5 text-xs font-bold text-sky-200">
            <KeyRound className="h-3.5 w-3.5 text-amber-300" />
            <span>개인정보 없이 4자리 PIN으로 기기 연동</span>
          </div>
          <h2 className="text-xl font-black tracking-tight text-white">서기관 금고 4자리 PIN</h2>
          <p className="mt-0.5 text-xs font-medium text-slate-300 sm:text-sm">
            기존 번호는 바로 이어지고, 새 번호는 즉시 등록됩니다.
          </p>
        </div>

        {/* 4-Digit Slot Display */}
        <div className="mb-3.5 flex justify-center gap-2.5">
          {[0, 1, 2, 3].map((idx) => {
            const char = pin[idx];
            return (
              <div
                key={`${idx}-${char ?? ''}`}
                className={`${char ? 'pin-slot-pop ' : ''}cyber-clip-sm flex h-13 w-13 items-center justify-center border font-mono text-2xl font-black transition sm:h-14 sm:w-14 ${
                  char
                    ? 'border-amber-300 bg-amber-300/15 text-amber-200 shadow-[0_0_16px_rgba(232,197,107,0.28)]'
                    : 'border-slate-700 bg-[#0B1020] text-slate-500'
                }`}
              >
                {char ?? '•'}
              </div>
            );
          })}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-rose-400/60 bg-rose-500/15 px-3 py-1.5 text-center text-xs font-bold text-rose-200 sm:text-sm"
          >
            {errorMsg}
          </div>
        )}

        {/* Musical Tactical Keypad */}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={loading}
              onClick={() => handleDigit(digit)}
              className="btn-game h-12 sm:h-13 border-slate-600 bg-[#192442] font-mono text-2xl font-black text-white hover:border-amber-300/75 hover:bg-[#223057]"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              soundManager.playSfx('click');
              setPin('');
              setErrorMsg(null);
            }}
            className="btn-game h-12 sm:h-13 border-amber-300/45 bg-amber-400/15 text-sm font-black text-amber-200 hover:bg-amber-400/25"
          >
            초기화
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleDigit('0')}
            className="btn-game h-12 sm:h-13 border-slate-600 bg-[#192442] font-mono text-2xl font-black text-white hover:border-amber-300/75 hover:bg-[#223057]"
          >
            0
          </button>

          <button
            type="button"
            disabled={loading || pin.length === 0}
            onClick={handleBackspace}
            aria-label="지우기"
            className="btn-game h-12 sm:h-13 border-rose-400/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
          >
            <Delete className="h-6 w-6" />
          </button>
        </div>
      </div>

      {/* Modal: New Profile Creation or Collision Resolution (portaled to body for clean stacking) */}
      {modalMode !== 'none' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !loading) closeModal();
            }}
            className="modal-fade-in fixed inset-0 z-[100] flex items-center justify-center bg-[#070B16]/90 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="pin-modal-title"
              className="modal-card-in card-game cyber-clip max-h-[92dvh] w-full max-w-md overflow-y-auto border-amber-300/45 bg-[#121A30] p-6 text-slate-100"
            >
              {modalMode === 'create' ? (
                <>
                  <div className="mb-4 flex items-center gap-2.5">
                    <span className="cyber-clip-sm bg-sky-400 px-3 py-1 font-mono text-xs font-black text-slate-950">
                      신규 PIN {pin}
                    </span>
                    <h3 id="pin-modal-title" className="text-xl font-black text-white">
                      신규 기록관 등록
                    </h3>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="mb-4 rounded-lg border border-rose-400/60 bg-rose-500/15 px-3 py-2 text-center text-sm font-bold text-rose-200"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-sm font-bold text-slate-300">
                        호칭 (선택 · 미입력 시 &lsquo;수습 기록관&rsquo;)
                      </label>
                      <input
                        type="text"
                        maxLength={16}
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            void handleCreateAccount();
                          }
                        }}
                        autoFocus
                        enterKeyHint="go"
                        placeholder="예: 에단, 도윤, 서연"
                        className="w-full rounded-lg border border-slate-600 bg-[#0B1020] px-4 py-3 text-base font-bold text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                      />
                    </div>

                    <div>
                      <span className="mb-1.5 block text-sm font-bold text-slate-300">
                        길드 인장 선택
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {CREST_OPTIONS.map((id) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              soundManager.playSfx('click');
                              setAvatarId(id);
                            }}
                            className={`cyber-clip-sm flex flex-col items-center border p-2.5 text-[11px] font-bold transition ${
                              avatarId === id
                                ? 'border-amber-300 bg-amber-300/15 text-amber-200'
                                : 'border-slate-700 bg-[#0B1020] text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            <GuildCrest id={id} size={30} />
                            <span className="mt-1.5 leading-tight">{CREST_META[id].label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="mb-1.5 block text-sm font-bold text-slate-300">
                        해설 밀도 설정
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playSfx('click');
                            setGuideMode('friendly');
                          }}
                          className={`cyber-clip-sm border p-3 text-left text-xs font-bold ${
                            guideMode === 'friendly'
                              ? 'border-sky-300 bg-sky-400/15 text-white'
                              : 'border-slate-700 bg-[#0B1020] text-slate-400'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-sm font-black text-sky-300">
                            <Compass className="h-4 w-4" />
                            <span>상세 해설</span>
                          </div>
                          <div className="mt-0.5 text-slate-300">기초·초중급 권장</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playSfx('click');
                            setGuideMode('fast');
                          }}
                          className={`cyber-clip-sm border p-3 text-left text-xs font-bold ${
                            guideMode === 'fast'
                              ? 'border-amber-300 bg-amber-300/15 text-white'
                              : 'border-slate-700 bg-[#0B1020] text-slate-400'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-sm font-black text-amber-300">
                            <Zap className="h-4 w-4" />
                            <span>핵심 요약</span>
                          </div>
                          <div className="mt-0.5 text-slate-300">성인·실무자 권장</div>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex gap-3">
                    <GameButton
                      variant="neutral"
                      className="flex-1"
                      onClick={() => {
                        setModalMode('none');
                        setErrorMsg(null);
                        setPin('');
                      }}
                    >
                      취소
                    </GameButton>
                    <GameButton
                      variant="gold"
                      className="flex-[2]"
                      disabled={loading}
                      onClick={() => void handleCreateAccount()}
                    >
                      <ShieldCheck className="h-5 w-5" />
                      아카데미 입장
                    </GameButton>
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-3 flex items-center gap-2.5">
                    <span className="cyber-clip-sm bg-amber-300 px-3 py-1 font-mono text-xs font-black text-slate-950">
                      PIN {pin}
                    </span>
                    <h3 id="pin-modal-title" className="text-xl font-black text-white">
                      기존 기록이 확인되었습니다
                    </h3>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="mb-4 rounded-lg border border-rose-400/60 bg-rose-500/15 px-3 py-2 text-center text-sm font-bold text-rose-200"
                    >
                      {errorMsg}
                    </div>
                  )}

                  {collisionSummary && (
                    <div className="mb-4 rounded-lg border border-amber-300/35 bg-[#0B1020] p-4">
                      <div className="flex items-center gap-3">
                        <GuildCrest id={collisionSummary.avatarId} size={38} />
                        <div>
                          <div className="text-base font-black text-white">
                            {collisionSummary.nickname}
                          </div>
                          <div className="text-xs font-bold text-sky-300">
                            {RANK_INFO[collisionSummary.rankLevel]?.badge} · Lv.
                            {collisionSummary.rankLevel}{' '}
                            {RANK_INFO[collisionSummary.rankLevel]?.title} · 최근 스테이지{' '}
                            {collisionSummary.lastStageId}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    <GameButton
                      variant="primary"
                      className="w-full"
                      disabled={loading}
                      onClick={() => void handleLoginExisting()}
                    >
                      기존 기록 이어하기
                    </GameButton>

                    <div className="rounded-lg border border-dashed border-slate-600 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-300">
                          타인이 사용 중인 번호라면 빈 번호를 추천받으세요.
                        </span>
                        <button
                          type="button"
                          onClick={() => void fetchSuggestions()}
                          disabled={suggestLoading}
                          className="cyber-clip-sm inline-flex shrink-0 items-center gap-1 bg-amber-300 px-2.5 py-1 text-xs font-black text-slate-950 hover:bg-amber-200"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${suggestLoading ? 'animate-spin' : ''}`}
                          />
                          빈 번호 추천
                        </button>
                      </div>

                      {suggestions.length > 0 && (
                        <div className="mt-2.5 flex gap-2">
                          {suggestions.map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('choice');
                                setPin(s);
                                setSuggestions([]);
                                setErrorMsg(null);
                                setModalMode('create');
                              }}
                              className="cyber-clip-sm flex-1 border border-sky-400/50 bg-[#0B1020] py-2 font-mono text-base font-black text-sky-300 hover:bg-sky-500/15"
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <GameButton
                      variant="neutral"
                      size="md"
                      className="w-full"
                      onClick={() => {
                        setModalMode('none');
                        setSuggestions([]);
                        setErrorMsg(null);
                        setPin('');
                      }}
                    >
                      다른 번호 직접 입력
                    </GameButton>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
