import React, { useId } from 'react';

interface LogoProps {
  size?: number;
  showText?: boolean;
  subtitle?: string;
}

export const AccountZoneLogo: React.FC<LogoProps> = ({
  size = 34,
  showText = true,
  subtitle,
}) => {
  const gradId = useId();
  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradId} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F6D876" />
            <stop offset="50%" stopColor="#F2C94C" />
            <stop offset="100%" stopColor="#D4AF37" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="#0B1320" stroke="#243656" strokeWidth="2" />
        <path
          d="M32 10L50 17V31C50 42.5 42.3 51.4 32 54.5C21.7 51.4 14 42.5 14 31V17L32 10Z"
          fill="#131F33"
          stroke={`url(#${gradId})`}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M27 23.5L41.5 31.8L27 40.1V23.5Z"
          fill={`url(#${gradId})`}
          stroke={`url(#${gradId})`}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <div className="flex flex-col leading-none">
          <span className="text-[16px] font-extrabold tracking-tight text-white whitespace-nowrap">
            Account<span className="text-[#F2C94C]">Zone</span>
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-[#94A3B8] mt-0.5 whitespace-nowrap">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
