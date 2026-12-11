import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const PAD_MAP = {
  none: '',
  sm: 'p-2.5',
  md: 'p-3.5',
  lg: 'p-5',
};

export function Card({
  elevated = false,
  padding = 'md',
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`${
        elevated ? 'mf-glass' : 'mf-glass-subtle'
      } rounded-[var(--mf-radius-lg)] ${PAD_MAP[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
