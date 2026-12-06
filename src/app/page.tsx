'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { BookOpen, Compass, Printer, Sparkles } from 'lucide-react';
import { soundManager } from '@/engine/vn/soundManager';
import { assetPath } from '@/lib/assetPath';
import { PinKeypad } from '@/components/auth/PinKeypad';
import { RuneParticles } from '@/components/game-ui/RuneParticles';
import { GameButton } from '@/components/game-ui/GameButton';
import { useAuthStore } from '@/stores/useAuthStore';
import { RANK_INFO } from '@/lib/types/learner';

export default function HomePage() {
  const initialized = useAuthStore((s) => s.initialized);
  const profile = useAuthStore((s) => s.profile);
  const logout = useAuthStore((s) => s.logout);

  useEffect(() => {
    soundManager.setTrack('title');
  }, []);

  return (
    <main className="cyber-grid-bg relative min-h-[100dvh] overflow-x-hidden bg-[#0B1020] text-slate-100 lg:h-[100dvh] lg:overflow-hidden">
      {/* Illustrated Background */}
      <Image
        src={assetPath('/assets/bg/academy-gate.webp')}
        alt="아르카나 서기관 아카데미"
        fill
        priority
        className="object-cover object-center opacity-40"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#0B1020]/95 via-[#121A30]/82 to-[#0B1020]/95" />
      <RuneParticles />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-6xl flex-col items-center justify-center gap-6 px-4 py-6 lg:h-full lg:flex-row lg:gap-10 lg:py-3">
        {/* Left Hero Column */}
        <div className="flex-1 text-center lg:text-left">
          <div className="cyber-clip-sm mb-3 inline-flex items-center gap-2 border border-amber-300/45 bg-[#121A30]/90 px-3.5 py-1 text-xs font-bold text-amber-200 shadow lg:mb-2">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>초보자부터 실무 아키텍트까지 · 비주얼노벨 마크다운 연대기</span>
          </div>

          <h1 className="text-3xl font-black leading-[1.12] tracking-tight text-white sm:text-4xl lg:text-5xl">
            스크립트 길드
            <span className="mt-1 block bg-gradient-to-r from-amber-200 via-amber-300 to-sky-300 bg-clip-text text-xl text-transparent sm:text-2xl lg:text-3xl">
              마크다운 아카이브 연대기
            </span>
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm font-medium leading-relaxed text-slate-300 sm:text-base lg:mx-0 lg:mt-2">
            문단과 계층 제목부터 GFM 표, 체크리스트, GitHub Alerts, 실무 README와 웹 접근성까지.
            <br />
            네 명의 길드 동료와 함께 문서를 설계하고{' '}
            <strong className="text-amber-300">숫자 4자리 PIN</strong>으로 PC·모바일 어디서나
            기록을 이어가세요.
          </p>

          {/* Borderless Standing Cast Lineup */}
          <div className="mt-5 flex items-end justify-center gap-2 sm:gap-4 lg:mt-4 lg:justify-start">
            {[
              { name: '루나', role: '수석 기록관', src: assetPath('/assets/chars/luna-default.webp') },
              { name: '케인', role: '길드 마스터', src: assetPath('/assets/chars/kain-default.webp') },
              { name: '피코', role: '견습 기록관', src: assetPath('/assets/chars/pico-default.webp') },
              { name: '세라', role: '전략 총괄', src: assetPath('/assets/chars/sera-default.webp') },
            ].map((c) => (
              <div key={c.name} className="group flex flex-col items-center">
                <img
                  src={c.src}
                  alt={c.name}
                  decoding="async"
                  className="vn-sprite-mask h-28 w-auto object-contain object-bottom transition-transform duration-200 group-hover:-translate-y-1.5 sm:h-32 lg:h-[min(19dvh,136px)]"
                />
                <div className="cyber-clip-sm -mt-2 border border-amber-300/35 bg-[#121A30] px-2.5 py-0.5 text-center">
                  <span className="block text-xs font-black text-amber-200">{c.name}</span>
                  <span className="hidden sm:block text-[10px] font-semibold text-slate-300">
                    {c.role}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Links */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 lg:mt-3.5 lg:justify-start">
            <Link
              href="/codex"
              className="cyber-clip-sm inline-flex min-h-[42px] items-center gap-2 border border-sky-300/40 bg-[#121A30]/90 px-4 py-2 text-sm font-bold text-slate-100 hover:border-sky-300 hover:text-sky-200"
            >
              <BookOpen className="h-4 w-4 text-sky-300" />
              <span>문법 도감 둘러보기</span>
            </Link>
            <Link
              href="/print"
              className="cyber-clip-sm inline-flex min-h-[42px] items-center gap-2 border border-amber-300/40 bg-[#121A30]/90 px-4 py-2 text-sm font-bold text-slate-100 hover:border-amber-300 hover:text-amber-200"
            >
              <Printer className="h-4 w-4 text-amber-300" />
              <span>A4 치트시트 · 학습지 출력</span>
            </Link>
          </div>
        </div>

        {/* Right PIN Terminal / Resume Card */}
        <div className="flex w-full max-w-md flex-col items-center gap-4">
          {!initialized ? (
            <div className="card-game cyber-clip flex min-h-[430px] w-full items-center justify-center border-amber-300/35 bg-[#121A30]/95 p-6 text-sm font-bold text-slate-300 lg:h-[440px]">
              서기관 세션 확인 중...
            </div>
          ) : profile ? (
            <div className="card-game cyber-clip w-full border-amber-300/45 bg-[#121A30] p-5 text-slate-100">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-sky-300">활성화된 기록관 세션</div>
                  <div className="mt-0.5 text-lg font-black text-white">
                    {RANK_INFO[profile.rankLevel].badge} · {profile.nickname} (Lv.
                    {profile.rankLevel})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:border-rose-400"
                >
                  다른 PIN
                </button>
              </div>
              <GameButton href="/map" variant="gold" className="mt-3 w-full">
                <Compass className="h-5 w-5" />
                연대기 맵으로 이어하기
              </GameButton>
            </div>
          ) : (
            <PinKeypad />
          )}
        </div>
      </div>
    </main>
  );
}
