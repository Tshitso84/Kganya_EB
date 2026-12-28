import { ReactNode } from 'react';
import { clsx } from 'clsx';

interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info' | 'secondary' | 'tertiary';
  size?: 'sm' | 'md';
}

export function Badge({ children, variant = 'default', size = 'md' }: BadgeProps) {
  const variants = {
    default: 'bg-surface-container text-on-surface-variant',
    success: 'bg-green-100 text-green-900',
    warning: 'bg-amber-100 text-amber-900',
    error: 'bg-red-100 text-red-900',
    info: 'bg-blue-100 text-blue-900',
    secondary: 'bg-secondary/10 text-secondary',
    tertiary: 'bg-tertiary-container text-on-tertiary-container'
  };
  
  const sizes = {
    sm: 'px-2.5 py-0.5 text-xs',
    md: 'px-3 py-1 text-xs'
  };
  
  return (
    <span className={clsx(
      'inline-flex items-center rounded-md font-semibold label-sm whitespace-nowrap shrink-0 capitalize',
      variants[variant],
      sizes[size]
    )}>
      {children}
    </span>
  );
}