import React from 'react';

export const ACCOUNTZONE_LOGO_SRC = '/assets/aistudio/1798171387389_1ea190b1.jpg';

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
  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      <div
        className="rounded-full overflow-hidden shrink-0 bg-[#05070B] ring-1 ring-[#F2C94C]/35"
        style={{ width: size, height: size }}
      >
        <img
          src={ACCOUNTZONE_LOGO_SRC}
          alt="Logo AccountZone"
          width={size}
          height={size}
          className="w-full h-full object-cover object-center scale-[1.28]"
          draggable={false}
        />
      </div>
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
