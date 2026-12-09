import React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]/30 dark:focus-visible:ring-[#F4F4F5]/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F6F3] dark:focus-visible:ring-offset-[#0E0E10] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        primary:
          'bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F4F5] dark:hover:bg-[#E4E4E7] text-white dark:text-[#0E0E10]',
        secondary:
          'bg-[#FFFFFF] dark:bg-[#151518] text-[#171717] dark:text-[#F4F4F5] border border-[#E8E6E1] dark:border-[#27272A] hover:bg-[#F1EFEA] dark:hover:bg-[#1D1D22]',
        ghost:
          'text-[#71717A] dark:text-[#A1A1AA] hover:text-[#171717] dark:hover:text-[#F4F4F5] hover:bg-[#ECEAE4] dark:hover:bg-[#1D1D22]',
        danger:
          'bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#EF4444] dark:hover:bg-[#DC2626] text-white',
        outlineDanger:
          'border border-[#DC2626]/30 dark:border-[#EF4444]/40 text-[#DC2626] dark:text-[#EF4444] hover:bg-[#DC2626]/10 dark:hover:bg-[#EF4444]/10',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4 text-sm',
        lg: 'h-10 px-5 text-sm',
        icon: 'h-8 w-8 p-0',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
