import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '../../utils/cn';

interface StatusBadgeProps {
  status: 'online' | 'offline' | 'warning' | 'critical';
  label?: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  className,
}) => {
  const config = {
    online: {
      text: label ?? 'Online',
      icon: CheckCircle2,
      colorClass: 'text-[#16A34A] dark:text-[#22C55E]',
    },
    offline: {
      text: label ?? 'Offline',
      icon: XCircle,
      colorClass: 'text-[#DC2626] dark:text-[#EF4444]',
    },
    warning: {
      text: label ?? 'Warning',
      icon: AlertTriangle,
      colorClass: 'text-[#D97706] dark:text-[#F59E0B]',
    },
    critical: {
      text: label ?? 'Critical',
      icon: XCircle,
      colorClass: 'text-[#DC2626] dark:text-[#EF4444]',
    },
  }[status];

  const Icon = config.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap',
        config.colorClass,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{config.text}</span>
    </span>
  );
};
