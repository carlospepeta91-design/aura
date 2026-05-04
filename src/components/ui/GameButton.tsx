'use client';

import React from 'react';
import { motion } from 'framer-motion';

interface GameButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  className?: string;
  type?: 'button' | 'submit';
  style?: React.CSSProperties;
}

export default function GameButton({
  children,
  onClick,
  disabled = false,
  variant = 'primary',
  className = '',
  type = 'button',
  style,
}: GameButtonProps) {
  const variants = {
    primary:
      'bg-gradient-to-br from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white shadow-amber-500/30',
    secondary:
      'bg-gradient-to-br from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 text-slate-100 shadow-slate-700/30',
    danger:
      'bg-gradient-to-br from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 text-white shadow-rose-600/30',
  };

  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={style}
      whileHover={disabled ? undefined : { scale: 1.03 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className={`
        ${variants[variant]}
        px-4 py-2 rounded-lg font-semibold text-sm
        shadow-lg transition-all duration-150
        disabled:opacity-40 disabled:cursor-not-allowed disabled:saturate-50
        focus:outline-none focus:ring-2 focus:ring-white/30
        ${className}
      `}
    >
      {children}
    </motion.button>
  );
}
