import React from 'react';
import BlurText from './reactbits/BlurText';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
}

export function PageHeader({ title, subtitle, rightSlot }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="min-w-0">
        <div role="heading" aria-level={2}>
          <BlurText
            text={title}
            trigger="load"
            delay={35}
            stepDuration={0.22}
            blur={5}
            distance={10}
            direction="bottom"
            className="font-display text-2xl font-semibold text-slate-900 tracking-tight"
          />
        </div>
        <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}
