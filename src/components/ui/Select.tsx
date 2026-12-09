import React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';

export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;

export const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      'flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#1B2638] px-3 py-2 text-xs sm:text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#64748B] hover:border-[#CBD5E1] dark:hover:border-[#334460] data-[state=open]:border-[#4F46E5] dark:data-[state=open]:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 dark:focus:ring-[#6366F1]/35 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer whitespace-nowrap transition-colors',
      className
    )}
    {...props}
  >
    <span className="min-w-0 flex-1 truncate text-left">{children}</span>
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748B] dark:text-[#94A3B8] transition-transform duration-150 [[data-state=open]>&]:rotate-180" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = 'SelectTrigger';

export const SelectContent = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(
  (
    {
      className,
      children,
      position = 'popper',
      align = 'start',
      sideOffset = 6,
      collisionPadding = 12,
      ...props
    },
    ref
  ) => (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        ref={ref}
        position={position}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          'z-50 max-h-[min(280px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D] text-[#0F172A] dark:text-[#F1F5F9] shadow-xl ring-1 ring-black/5 dark:ring-white/5',
          className
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className="p-1 max-h-[min(272px,var(--radix-select-content-available-height))] overflow-y-auto">
          {children}
        </SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
);
SelectContent.displayName = 'SelectContent';

export const SelectItem = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      'relative flex w-full cursor-pointer select-none items-center rounded-md py-1.5 pl-8 pr-3 text-xs sm:text-sm text-[#0F172A] dark:text-[#F1F5F9] outline-none transition-colors hover:bg-[#F1F5F9] dark:hover:bg-[#1B2638] focus:bg-[#F1F5F9] dark:focus:bg-[#1B2638] data-[state=checked]:font-medium data-[state=checked]:text-[#4F46E5] dark:data-[state=checked]:text-[#818CF8] data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className
    )}
    {...props}
  >
    <span className="absolute left-2.5 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#6366F1]" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
));
SelectItem.displayName = 'SelectItem';
