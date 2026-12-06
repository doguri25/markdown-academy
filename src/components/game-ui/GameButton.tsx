'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import Link from 'next/link';
import { soundManager } from '@/engine/vn/soundManager';

type GameVariant = 'primary' | 'gold' | 'emerald' | 'rose' | 'neutral';

interface GameButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameVariant;
  size?: 'md' | 'lg' | 'xl';
  silent?: boolean;
  href?: string;
  prefetch?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<GameVariant, string> = {
  primary:
    'bg-gradient-to-r from-indigo-600 to-sky-600 text-white font-bold border-sky-300/45 hover:shadow-[0_0_18px_rgba(56,189,248,0.35)]',
  gold: 'bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 text-slate-950 font-black border-amber-200/75 hover:shadow-[0_0_18px_rgba(232,197,107,0.4)]',
  emerald:
    'bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 font-black border-teal-200/65 hover:shadow-[0_0_18px_rgba(52,211,153,0.35)]',
  rose: 'bg-gradient-to-r from-rose-600 to-pink-600 text-white font-bold border-rose-300/50 hover:shadow-[0_0_18px_rgba(244,63,94,0.35)]',
  neutral:
    'bg-slate-100 dark:bg-slate-800/95 text-slate-900 dark:text-slate-100 font-bold border-slate-300 dark:border-slate-600 hover:border-amber-400/70',
};

const SIZE_CLASSES = {
  md: 'min-h-[48px] px-4 py-2 text-base',
  lg: 'min-h-[54px] px-6 py-3 text-lg',
  xl: 'min-h-[60px] px-8 py-3.5 text-lg md:text-xl',
};

export function GameButton({
  variant = 'primary',
  size = 'lg',
  silent = false,
  href,
  prefetch,
  className = '',
  onClick,
  type = 'button',
  children,
  ...rest
}: GameButtonProps) {
  const classes = `btn-game ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`;

  if (href) {
    return (
      <Link
        href={href}
        prefetch={prefetch}
        onClick={() => {
          if (!silent) soundManager.playSfx('click');
        }}
        className={classes}
      >
        {children}
      </Link>
    );
  }

  return (
    <button
      {...rest}
      type={type}
      onClick={(e) => {
        if (!silent) soundManager.playSfx('click');
        onClick?.(e);
      }}
      className={classes}
    >
      {children}
    </button>
  );
}
