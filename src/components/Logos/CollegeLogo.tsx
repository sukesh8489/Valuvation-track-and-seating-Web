/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface CollegeLogoProps {
  className?: string;
  size?: number;
  showText?: boolean;
}

export const CollegeLogo: React.FC<CollegeLogoProps> = ({
  className = '',
  size = 32,
  showText = false,
}) => {
  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <img
        src="/assets/aistudio/APP_LOGO_6a590bd5.jpeg"
        alt="Jaya Educational Trust Logo"
        width={size}
        height={size}
        className="rounded-full object-cover border border-slate-200 flex-shrink-0"
        onError={(e) => {
          // Fallback if image fails to load
          (e.target as HTMLElement).style.display = 'none';
        }}
      />
      {showText && (
        <div className="leading-tight">
          <div className="text-xs font-bold tracking-tight text-slate-900 uppercase">
            Jaya Educational Trust
          </div>
          <div className="text-[10px] text-slate-500 font-medium">
            Central Valuation Portal
          </div>
        </div>
      )}
    </div>
  );
};
