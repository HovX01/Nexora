import React from 'react';
import { Globe2 } from 'lucide-react';
import { cn } from '../../utils/cn';

interface CountryFlagProps {
  code?: string | null;
  title?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CountryFlagProps['size']>, string> = {
  sm: 'h-[14px] w-[20px] rounded-[2.5px]',
  md: 'h-[15px] w-[21px] rounded-[3px]',
  lg: 'h-[18px] w-[25px] rounded-[3.5px]',
};

function renderFlagSvgBody(code: string): React.ReactNode | null {
  switch (code) {
    case 'DE':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#18181B" />
          <rect width="24" height="6" y="6" fill="#DD0000" />
          <rect width="24" height="6" y="12" fill="#FFCE00" />
        </>
      );
    case 'US':
      return (
        <>
          <rect width="24" height="18" fill="#FFFFFF" />
          <rect width="24" height="1.5" y="0" fill="#B22234" />
          <rect width="24" height="1.5" y="3" fill="#B22234" />
          <rect width="24" height="1.5" y="6" fill="#B22234" />
          <rect width="24" height="1.5" y="9" fill="#B22234" />
          <rect width="24" height="1.5" y="12" fill="#B22234" />
          <rect width="24" height="1.5" y="15" fill="#B22234" />
          <rect width="24" height="1.5" y="16.5" fill="#B22234" />
          <rect width="10.5" height="9.5" x="0" y="0" fill="#3C3B6E" />
          <g fill="#FFFFFF" opacity="0.92">
            <circle cx="2.1" cy="2" r="0.6" />
            <circle cx="5.2" cy="2" r="0.6" />
            <circle cx="8.3" cy="2" r="0.6" />
            <circle cx="3.6" cy="4.2" r="0.6" />
            <circle cx="6.8" cy="4.2" r="0.6" />
            <circle cx="2.1" cy="6.4" r="0.6" />
            <circle cx="5.2" cy="6.4" r="0.6" />
            <circle cx="8.3" cy="6.4" r="0.6" />
            <circle cx="3.6" cy="8.1" r="0.55" />
            <circle cx="6.8" cy="8.1" r="0.55" />
          </g>
        </>
      );
    case 'SG':
      return (
        <>
          <rect width="24" height="9" y="0" fill="#EF3340" />
          <rect width="24" height="9" y="9" fill="#FFFFFF" />
          <circle cx="6.2" cy="4.5" r="2.7" fill="#FFFFFF" />
          <circle cx="7.2" cy="4.5" r="2.3" fill="#EF3340" />
          <g fill="#FFFFFF">
            <circle cx="8.6" cy="3.1" r="0.55" />
            <circle cx="9.8" cy="4.0" r="0.55" />
            <circle cx="9.4" cy="5.5" r="0.55" />
            <circle cx="7.8" cy="5.5" r="0.55" />
            <circle cx="7.4" cy="4.0" r="0.55" />
          </g>
        </>
      );
    case 'JP':
      return (
        <>
          <rect width="24" height="18" fill="#FFFFFF" />
          <circle cx="12" cy="9" r="5" fill="#BC002D" />
        </>
      );
    case 'GB':
    case 'UK':
      return (
        <>
          <rect width="24" height="18" fill="#012169" />
          <path d="M0 0 L24 18 M24 0 L0 18" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0 0 L24 18 M24 0 L0 18" stroke="#C8102E" strokeWidth="1.4" />
          <path d="M12 0 V18 M0 9 H24" stroke="#FFFFFF" strokeWidth="5" />
          <path d="M12 0 V18 M0 9 H24" stroke="#C8102E" strokeWidth="2.8" />
        </>
      );
    case 'NL':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#AE1C28" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#21468B" />
        </>
      );
    case 'FI':
      return (
        <>
          <rect width="24" height="18" fill="#FFFFFF" />
          <rect width="24" height="4.2" y="6.9" fill="#003580" />
          <rect width="4.2" height="18" x="6.8" fill="#003580" />
        </>
      );
    case 'BR':
      return (
        <>
          <rect width="24" height="18" fill="#009B3A" />
          <polygon points="12,2.2 21.6,9 12,15.8 2.4,9" fill="#FEDF00" />
          <circle cx="12" cy="9" r="3.6" fill="#002776" />
          <path d="M8.7 8.4 Q12 7.2 15.3 9.7" stroke="#FFFFFF" strokeWidth="0.9" fill="none" />
        </>
      );
    case 'FR':
      return (
        <>
          <rect width="8" height="18" x="0" fill="#0055A4" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#EF4135" />
        </>
      );
    case 'CA':
      return (
        <>
          <rect width="6" height="18" x="0" fill="#D80621" />
          <rect width="12" height="18" x="6" fill="#FFFFFF" />
          <rect width="6" height="18" x="18" fill="#D80621" />
          <path
            d="M12 4.3 L13 7.2 L15.2 6.5 L14.2 9 L15.8 9.9 L13.4 11 L13.8 12.2 L12.4 11.9 L12.4 14.2 L11.6 14.2 L11.6 11.9 L10.2 12.2 L10.6 11 L8.2 9.9 L9.8 9 L8.8 6.5 L11 7.2 Z"
            fill="#D80621"
          />
        </>
      );
    case 'HK':
      return (
        <>
          <rect width="24" height="18" fill="#DE2910" />
          <g fill="#FFFFFF" transform="translate(12 9)">
            <circle cx="0" cy="-3.2" r="1.5" />
            <circle cx="3.0" cy="-1.0" r="1.5" />
            <circle cx="1.9" cy="2.6" r="1.5" />
            <circle cx="-1.9" cy="2.6" r="1.5" />
            <circle cx="-3.0" cy="-1.0" r="1.5" />
            <circle cx="0" cy="0" r="1.1" fill="#DE2910" />
          </g>
        </>
      );
    case 'TW':
      return (
        <>
          <rect width="24" height="18" fill="#FE0000" />
          <rect width="12" height="9" fill="#000095" />
          <circle cx="6" cy="4.5" r="2.2" fill="#FFFFFF" />
        </>
      );
    case 'KR':
      return (
        <>
          <rect width="24" height="18" fill="#FFFFFF" />
          <circle cx="12" cy="9" r="4.2" fill="#0047A0" />
          <path d="M7.8 9 A4.2 4.2 0 0 1 16.2 9 A2.1 2.1 0 0 1 12 9 A2.1 2.1 0 0 0 7.8 9 Z" fill="#CD2E3A" />
          <g stroke="#18181B" strokeWidth="1" strokeLinecap="round">
            <line x1="4.2" y1="5.2" x2="6.6" y2="3.2" />
            <line x1="17.4" y1="3.2" x2="19.8" y2="5.2" />
            <line x1="4.2" y1="12.8" x2="6.6" y2="14.8" />
            <line x1="17.4" y1="14.8" x2="19.8" y2="12.8" />
          </g>
        </>
      );
    case 'CN':
      return (
        <>
          <rect width="24" height="18" fill="#DE2910" />
          <polygon points="5,3 5.7,5 7.8,5 6.1,6.2 6.7,8.2 5,7 3.3,8.2 3.9,6.2 2.2,5 4.3,5" fill="#FFDE00" />
          <g fill="#FFDE00">
            <circle cx="9.6" cy="2.6" r="0.65" />
            <circle cx="10.8" cy="4.5" r="0.65" />
            <circle cx="10.8" cy="6.8" r="0.65" />
            <circle cx="9.5" cy="8.5" r="0.65" />
          </g>
        </>
      );
    case 'AU':
      return (
        <>
          <rect width="24" height="18" fill="#012169" />
          <rect width="11" height="8" fill="#012169" />
          <path d="M0 0 L11 8 M11 0 L0 8" stroke="#FFFFFF" strokeWidth="1.4" />
          <path d="M5.5 0 V8 M0 4 H11" stroke="#FFFFFF" strokeWidth="2.4" />
          <path d="M5.5 0 V8 M0 4 H11" stroke="#C8102E" strokeWidth="1.2" />
          <g fill="#FFFFFF">
            <circle cx="5.5" cy="13.2" r="1.4" />
            <circle cx="17.5" cy="5.0" r="0.8" />
            <circle cx="20.4" cy="7.8" r="0.8" />
            <circle cx="15.4" cy="8.5" r="0.8" />
            <circle cx="18.2" cy="12.6" r="0.9" />
          </g>
        </>
      );
    case 'CH':
      return (
        <>
          <rect width="24" height="18" fill="#DA291C" />
          <rect x="10.2" y="4.2" width="3.6" height="9.6" fill="#FFFFFF" />
          <rect x="7.2" y="7.2" width="9.6" height="3.6" fill="#FFFFFF" />
        </>
      );
    case 'AT':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#ED2939" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#ED2939" />
        </>
      );
    case 'SE':
      return (
        <>
          <rect width="24" height="18" fill="#006AA7" />
          <rect width="24" height="3.6" y="7.2" fill="#FECC02" />
          <rect width="3.6" height="18" x="7" fill="#FECC02" />
        </>
      );
    case 'NO':
      return (
        <>
          <rect width="24" height="18" fill="#BA0C2F" />
          <rect width="24" height="4.8" y="6.6" fill="#FFFFFF" />
          <rect width="4.8" height="18" x="6.4" fill="#FFFFFF" />
          <rect width="24" height="2.4" y="7.8" fill="#00205B" />
          <rect width="2.4" height="18" x="7.6" fill="#00205B" />
        </>
      );
    case 'DK':
      return (
        <>
          <rect width="24" height="18" fill="#C8102E" />
          <rect width="24" height="3.2" y="7.4" fill="#FFFFFF" />
          <rect width="3.2" height="18" x="7.2" fill="#FFFFFF" />
        </>
      );
    case 'PL':
      return (
        <>
          <rect width="24" height="9" y="0" fill="#FFFFFF" />
          <rect width="24" height="9" y="9" fill="#DC143C" />
        </>
      );
    case 'IT':
      return (
        <>
          <rect width="8" height="18" x="0" fill="#009246" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#CE2B37" />
        </>
      );
    case 'ES':
      return (
        <>
          <rect width="24" height="4.5" y="0" fill="#AA151B" />
          <rect width="24" height="9" y="4.5" fill="#F1BF00" />
          <rect width="24" height="4.5" y="13.5" fill="#AA151B" />
          <rect x="6" y="6.8" width="2.8" height="4.4" rx="0.6" fill="#AA151B" opacity="0.85" />
        </>
      );
    case 'IE':
      return (
        <>
          <rect width="8" height="18" x="0" fill="#169B62" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#FF883E" />
        </>
      );
    case 'LU':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#EF3340" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#00A3E0" />
        </>
      );
    case 'RU':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#FFFFFF" />
          <rect width="24" height="6" y="6" fill="#0039A6" />
          <rect width="24" height="6" y="12" fill="#D52B1E" />
        </>
      );
    case 'TR':
      return (
        <>
          <rect width="24" height="18" fill="#E30A17" />
          <circle cx="9.6" cy="9" r="4.3" fill="#FFFFFF" />
          <circle cx="10.8" cy="9" r="3.4" fill="#E30A17" />
          <polygon points="15.2,7.2 15.7,8.6 17.1,8.6 16,9.4 16.4,10.8 15.2,10 14,10.8 14.4,9.4 13.3,8.6 14.7,8.6" fill="#FFFFFF" />
        </>
      );
    case 'IN':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#FF9933" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#138808" />
          <circle cx="12" cy="9" r="2.1" fill="none" stroke="#000080" strokeWidth="0.8" />
        </>
      );
    case 'VN':
      return (
        <>
          <rect width="24" height="18" fill="#DA251D" />
          <polygon points="12,4.2 13.2,7.8 17,7.8 13.9,10 15.1,13.6 12,11.4 8.9,13.6 10.1,10 7,7.8 10.8,7.8" fill="#FFFF00" />
        </>
      );
    case 'TH':
      return (
        <>
          <rect width="24" height="3" y="0" fill="#A51931" />
          <rect width="24" height="3" y="3" fill="#F4F5F8" />
          <rect width="24" height="6" y="6" fill="#2D2A4A" />
          <rect width="24" height="3" y="12" fill="#F4F5F8" />
          <rect width="24" height="3" y="15" fill="#A51931" />
        </>
      );
    case 'MY':
      return (
        <>
          <rect width="24" height="18" fill="#FFFFFF" />
          <rect width="24" height="2" y="0" fill="#CC0001" />
          <rect width="24" height="2" y="4" fill="#CC0001" />
          <rect width="24" height="2" y="8" fill="#CC0001" />
          <rect width="24" height="2" y="12" fill="#CC0001" />
          <rect width="24" height="2" y="16" fill="#CC0001" />
          <rect width="12" height="10" fill="#010066" />
          <circle cx="5.2" cy="5" r="2.7" fill="#FFCC00" />
          <circle cx="6.2" cy="5" r="2.2" fill="#010066" />
          <circle cx="8.4" cy="5" r="1.1" fill="#FFCC00" />
        </>
      );
    case 'ID':
      return (
        <>
          <rect width="24" height="9" y="0" fill="#CE1126" />
          <rect width="24" height="9" y="9" fill="#FFFFFF" />
        </>
      );
    case 'UA':
      return (
        <>
          <rect width="24" height="9" y="0" fill="#005BBB" />
          <rect width="24" height="9" y="9" fill="#FFD500" />
        </>
      );
    case 'RO':
      return (
        <>
          <rect width="8" height="18" x="0" fill="#002B7F" />
          <rect width="8" height="18" x="8" fill="#FCD116" />
          <rect width="8" height="18" x="16" fill="#CE1126" />
        </>
      );
    case 'BG':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#FFFFFF" />
          <rect width="24" height="6" y="6" fill="#00966E" />
          <rect width="24" height="6" y="12" fill="#D62612" />
        </>
      );
    case 'BE':
      return (
        <>
          <rect width="8" height="18" x="0" fill="#18181B" />
          <rect width="8" height="18" x="8" fill="#FDDA24" />
          <rect width="8" height="18" x="16" fill="#EF3340" />
        </>
      );
    case 'CZ':
      return (
        <>
          <rect width="24" height="9" y="0" fill="#FFFFFF" />
          <rect width="24" height="9" y="9" fill="#D7141A" />
          <polygon points="0,0 11,9 0,18" fill="#11457E" />
        </>
      );
    case 'PT':
      return (
        <>
          <rect width="9.5" height="18" x="0" fill="#006600" />
          <rect width="14.5" height="18" x="9.5" fill="#FF0000" />
          <circle cx="9.5" cy="9" r="3" fill="#FFCC00" />
        </>
      );
    case 'AE':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#00732F" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#18181B" />
          <rect width="6.5" height="18" x="0" fill="#FF0000" />
        </>
      );
    default:
      return null;
  }
}

/**
 * Crisp inline 4:3 SVG country flag that renders identically across Windows,
 * macOS, Linux, iOS, and Android (no broken Windows emoji glyphs, no external CDN).
 */
export const CountryFlag: React.FC<CountryFlagProps> = React.memo(
  ({ code, title, size = 'md', className }) => {
    const normalized = (code || '').trim().toUpperCase();
    const svgBody = renderFlagSvgBody(normalized);

    if (svgBody) {
      return (
        <span
          title={title ?? normalized}
          aria-label={title ?? normalized}
          className={cn(
            'inline-flex shrink-0 overflow-hidden ring-1 ring-black/10 dark:ring-white/15 shadow-[0_0.5px_1px_rgba(0,0,0,0.08)]',
            SIZE_CLASSES[size],
            className
          )}
        >
          <svg
            viewBox="0 0 24 18"
            className="h-full w-full block"
            aria-hidden="true"
            focusable="false"
          >
            {svgBody}
          </svg>
        </span>
      );
    }

    if (normalized === 'GL' || !/^[A-Z]{2}$/.test(normalized)) {
      return (
        <span
          title={title ?? 'Global'}
          aria-label={title ?? 'Global'}
          className={cn(
            'inline-flex shrink-0 items-center justify-center bg-[#F1EFEA] dark:bg-[#232328] text-[#71717A] dark:text-[#A1A1AA] ring-1 ring-black/5 dark:ring-white/10',
            SIZE_CLASSES[size],
            className
          )}
        >
          <Globe2 className="h-3 w-3" aria-hidden="true" />
        </span>
      );
    }

    // Fallback for rarer ISO codes: regional indicator emoji
    const flagEmoji = String.fromCodePoint(
      0x1f1e6 + normalized.charCodeAt(0) - 65,
      0x1f1e6 + normalized.charCodeAt(1) - 65
    );

    return (
      <span
        title={title ?? normalized}
        aria-label={title ?? normalized}
        className={cn(
          'inline-flex shrink-0 items-center justify-center text-sm leading-none select-none',
          className
        )}
      >
        {flagEmoji}
      </span>
    );
  }
);
CountryFlag.displayName = 'CountryFlag';
