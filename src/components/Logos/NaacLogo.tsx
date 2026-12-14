import React, { useState } from 'react';

interface NaacLogoProps {
  className?: string;
  size?: number;
  variant?: 'badge' | 'seal';
}

export const NaacLogo: React.FC<NaacLogoProps> = ({
  className = '',
  size = 36,
  variant = 'seal',
}) => {
  const [imgError, setImgError] = useState(false);

  if (variant === 'seal' && !imgError) {
    return (
      <img
        src="/assets/aistudio/download_b0ce2eb9.jpg"
        alt="NAAC A Grade Accredited"
        width={size}
        height={size}
        className={`rounded-full object-cover border border-amber-300 shadow-2xs flex-shrink-0 ${className}`}
        onError={() => setImgError(true)}
      />
    );
  }

  if (variant === 'seal') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`flex-shrink-0 ${className}`}
        aria-label="NAAC A Grade Seal"
      >
        <circle cx="24" cy="24" r="22" fill="#881337" stroke="#fbbf24" strokeWidth="1.5" />
        <circle cx="24" cy="24" r="18" fill="#4c0519" stroke="#991b1b" strokeWidth="1" />
        <text
          x="24"
          y="18"
          textAnchor="middle"
          fill="#fef08a"
          fontSize="7"
          fontWeight="800"
          letterSpacing="0.8"
          fontFamily="system-ui, sans-serif"
        >
          NAAC
        </text>
        <rect x="15" y="21" width="18" height="13" rx="2.5" fill="#e11d48" />
        <text
          x="24"
          y="31"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="10"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          A
        </text>
        <text
          x="24"
          y="40"
          textAnchor="middle"
          fill="#fbbf24"
          fontSize="4"
          fontWeight="700"
          letterSpacing="0.5"
          fontFamily="system-ui, sans-serif"
        >
          ACCREDITED
        </text>
      </svg>
    );
  }

  // Clean, modern text badge
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 text-slate-800 rounded-md text-xs select-none ${className}`}
      title="National Assessment and Accreditation Council - Accredited 'A' Grade"
    >
      <span className="font-extrabold text-[10px] text-rose-800 bg-rose-50 border border-rose-200 px-1 rounded">
        NAAC
      </span>
      <span className="font-semibold text-xs text-slate-900">
        Grade <strong className="text-rose-700">A</strong>
      </span>
    </div>
  );
};
