import { InputHTMLAttributes, forwardRef } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helperText, id, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
    
    return (
      <div className="w-full">
        {label && (
          <label 
            htmlFor={inputId} 
            className="block text-sm font-medium text-primary mb-2 label-md"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={twMerge(
            'w-full px-4 py-2.5 rounded-lg transition-all duration-150',
            'bg-white border border-primary/15 text-primary placeholder:text-outline/80',
            'focus-ghost',
            'disabled:bg-surface-container-low disabled:text-on-surface-variant disabled:cursor-not-allowed',
            error && 'bg-red-50 border-error focus:ring-error',
            className
          )}
          {...props}
        />
        {error && (
          <p className="mt-1.5 text-sm text-error label-sm">{error}</p>
        )}
        {helperText && !error && (
          <p className="mt-1.5 text-sm text-on-surface-variant label-sm">{helperText}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';