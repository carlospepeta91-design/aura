import React from 'react';

interface GameCardProps {
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
}

export default function GameCard({ children, className = '', glowColor }: GameCardProps) {
  const glow = glowColor
    ? `0 0 16px 2px ${glowColor}33`
    : undefined;

  return (
    <div
      className={`
        bg-gray-900/80 backdrop-blur-sm border border-white/10
        rounded-xl p-4 shadow-lg
        ${className}
      `}
      style={glow ? { boxShadow: glow } : undefined}
    >
      {children}
    </div>
  );
}
