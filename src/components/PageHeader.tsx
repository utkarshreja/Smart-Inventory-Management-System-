import React from 'react';
import BlurText from './reactbits/BlurText';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  contextLabel?: string;
  rightSlot?: React.ReactNode;
}

export function PageHeader({ title, subtitle, contextLabel, rightSlot }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="min-w-0">
        {contextLabel && (
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1 truncate tracking-wide">
            {contextLabel}
          </p>
        )}
        <div role="heading" aria-level={2}>
          <BlurText
            text={title}
            trigger="load"
            delay={35}
            stepDuration={0.22}
            blur={5}
            distance={10}
            direction="bottom"
            className="font-display text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-slate-50 tracking-tight leading-tight"
          />
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">{subtitle}</p>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}
