import { ButtonHTMLAttributes, forwardRef } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading, children, disabled, ...props }, ref) => {
    const baseStyles = clsx(
      'inline-flex items-center justify-center font-semibold whitespace-nowrap shrink-0',
      'rounded-lg transition-all duration-150 ease-out cursor-pointer',
      'focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2',
      'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
      'active:scale-[0.98]'
    );

    const variants = {
      primary: clsx(
        'btn-gradient text-white',
        'hover:shadow-ambient'
      ),
      secondary: clsx(
        'bg-primary-container text-white',
        'hover:bg-primary hover:shadow-ambient'
      ),
      tertiary: clsx(
        'text-primary underline-2 underline-offset-4 decoration-secondary',
        'hover:decoration-4 hover:bg-secondary/5'
      ),
      ghost: clsx(
        'text-primary/80 hover:text-primary hover:bg-primary/5'
      ),
      outline: clsx(
        'border border-primary/20 bg-white text-primary',
        'hover:border-secondary/60 hover:bg-secondary/5 hover:text-secondary'
      ),
      danger: clsx(
        'bg-red-700 text-white',
        'hover:bg-red-800 hover:shadow-ambient'
      )
    };

    const sizes = {
      sm: 'px-3 py-1.5 text-sm min-h-[36px]',
      md: 'px-5 py-2.5 text-sm sm:text-base min-h-[42px]',
      lg: 'px-7 py-3.5 text-base sm:text-lg min-h-[48px]'
    };

    return (
      <button
        ref={ref}
        className={twMerge(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Loading...
          </span>
        ) : children}
      </button>
    );
  }
);

Button.displayName = 'Button';