'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/cn';

interface StatsCard {
  label: string;
  value: number;
  icon: React.FC<{ className?: string }>;
  color: 'emerald' | 'amber' | 'sky' | 'violet' | 'red';
  trend?: { value: number; direction: 'up' | 'down' | 'flat' };
}

interface StatsCardsProps {
  cards: StatsCard[];
}

const COLOR_MAP: Record<string, { iconBg: string; iconText: string; border: string }> = {
  emerald: { iconBg: 'bg-emerald-500/10', iconText: 'text-emerald-400', border: 'border-emerald-500/20' },
  amber: { iconBg: 'bg-amber-500/10', iconText: 'text-amber-400', border: 'border-amber-500/20' },
  sky: { iconBg: 'bg-sky-500/10', iconText: 'text-sky-400', border: 'border-sky-500/20' },
  violet: { iconBg: 'bg-violet-500/10', iconText: 'text-violet-400', border: 'border-violet-500/20' },
  red: { iconBg: 'bg-red-500/10', iconText: 'text-red-400', border: 'border-red-500/20' },
};

function AnimatedNumber({ target }: { target: number }) {
  const [display, setDisplay] = useState(0);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    let start = 0;
    const duration = 800;
    const startTime = performance.now();

    function animate(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(eased * target);
      setDisplay(current);
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    }

    frameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameRef.current);
  }, [target]);

  return <>{display.toLocaleString()}</>;
}

export function StatsCards({ cards }: StatsCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card, i) => {
        const colors = COLOR_MAP[card.color] ?? COLOR_MAP.emerald;
        const Icon = card.icon;
        return (
          <div
            key={i}
            className={cn(
              'rounded-xl border bg-[var(--bg-elevated)] p-5 transition-shadow hover:shadow-md',
              'border-[var(--border-subtle)]',
            )}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--text-secondary)]">{card.label}</p>
              <div className={cn('flex h-9 w-9 items-center justify-center rounded-lg border', colors.iconBg, colors.border)}>
                <Icon className={cn('h-4 w-4', colors.iconText)} />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-[var(--text-primary)]">
              <AnimatedNumber target={card.value} />
            </p>
            {card.trend && (
              <p className={cn(
                'mt-1 text-[10px] font-medium',
                card.trend.direction === 'up' && 'text-emerald-400',
                card.trend.direction === 'down' && 'text-red-400',
                card.trend.direction === 'flat' && 'text-[var(--text-muted)]',
              )}>
                {card.trend.direction === 'up' ? '↑' : card.trend.direction === 'down' ? '↓' : '→'}
                {' '}{Math.abs(card.trend.value)}%
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}