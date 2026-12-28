import { ReactNode } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface CardProps {
  children: ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  onClick?: () => void;
  elevated?: boolean;
}

export function Card({ children, className, padding = 'md', onClick, elevated = false }: CardProps) {
  const paddingStyles = {
    none: '',
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8'
  };

  return (
    <div
      className={twMerge(
        'rounded-2xl transition-all duration-150',
        elevated 
          ? 'bg-white shadow-ambient border border-primary/[0.06]' 
          : 'bg-surface-container-low/80 border border-primary/[0.06]',
        paddingStyles[padding],
        onClick && 'cursor-pointer hover-lift hover:shadow-ambient-lg hover:border-secondary/20',
        className
      )}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  children: ReactNode;
  className?: string;
}

export function CardHeader({ children, className = '' }: CardHeaderProps) {
  return (
    <h3 className={clsx('font-serif text-xl font-semibold text-primary leading-snug tracking-tight', className)}>
      {children}
    </h3>
  );
}

interface CardContentProps {
  children: ReactNode;
  className?: string;
}

export function CardContent({ children, className = '' }: CardContentProps) {
  return (
    <div className={clsx('text-sm sm:text-[15px] text-on-surface-variant leading-relaxed', className)}>
      {children}
    </div>
  );
}

interface CardFooterProps {
  children: ReactNode;
  className?: string;
}

export function CardFooter({ children, className = '' }: CardFooterProps) {
  return (
    <div className={clsx('mt-6 pt-4', className)}>
      {children}
    </div>
  );
}