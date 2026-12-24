import React from 'react';
import { PRESET_AVATARS } from '../shared/gamesCatalog.ts';

interface GlyphProps {
  glyph: string;
  color: string;
  accent?: string;
  className?: string;
}

export function BaronCrownLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="baronGoldGrad" x1="4" y1="8" x2="44" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff4c4" />
          <stop offset="45%" stopColor="#f5c542" />
          <stop offset="100%" stopColor="#b47b14" />
        </linearGradient>
      </defs>
      <path
        d="M6 34L4 14L15 23L24 9L33 23L44 14L42 34H6Z"
        fill="url(#baronGoldGrad)"
        stroke="#fff3c4"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="6" y="36" width="36" height="5" rx="2.5" fill="url(#baronGoldGrad)" />
      <circle cx="24" cy="9" r="3" fill="#fff4c4" />
      <circle cx="4" cy="14" r="2.4" fill="#f5c542" />
      <circle cx="44" cy="14" r="2.4" fill="#f5c542" />
      <path d="M24 21L27 26L24 31L21 26L24 21Z" fill="#7c3aed" stroke="#fff4c4" strokeWidth="1" />
    </svg>
  );
}

export function SlotGlyph({ glyph, color, accent = '#fff4c4', className = 'w-10 h-10' }: GlyphProps) {
  switch (glyph) {
    case 'crown':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M7 33L5 14L15 23L24 9L33 23L43 14L41 33H7Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <rect x="7" y="35" width="34" height="5.5" rx="2.5" fill={color} stroke={accent} strokeWidth="1.5" />
          <circle cx="24" cy="24" r="3.2" fill={accent} />
          <circle cx="13" cy="27" r="1.8" fill="#ef4444" />
          <circle cx="35" cy="27" r="1.8" fill="#38bdf8" />
        </svg>
      );
    case 'seven':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M9 10H39V17.5L24 41H13L27.5 17.5H9V10Z" fill={color} stroke={accent} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M12.5 13H35.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
          <path d="M29 18L19 37" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity="0.35" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M13 9H35L43 19L24 41L5 19L13 9Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M5 19H43M13 9L19 19L24 41L29 19L35 9" stroke={accent} strokeWidth="1.4" opacity="0.8" />
          <polygon points="19,19 29,19 24,41" fill="#fff" opacity="0.18" />
        </svg>
      );
    case 'crystal':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <polygon points="24,4 36,16 32,42 24,44 16,42 12,16" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="24,4 30,18 24,44 18,18" fill="#fff" opacity="0.25" />
          <path d="M9 28L13 20L17 38L10 35L9 28Z" fill={color} stroke={accent} strokeWidth="1.4" opacity="0.88" />
          <path d="M39 28L35 20L31 38L38 35L39 28Z" fill={color} stroke={accent} strokeWidth="1.4" opacity="0.88" />
        </svg>
      );
    case 'gem':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <polygon points="24,6 40,18 34,39 14,39 8,18" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="24,12 33,20 29,33 19,33 15,20" fill="#fff" opacity="0.22" />
        </svg>
      );
    case 'ruby':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <polygon points="24,6 39,16 35,38 24,42 13,38 9,16" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="24,12 32,19 29,33 24,35 19,33 16,19" fill="#fff" opacity="0.28" />
        </svg>
      );
    case 'emerald':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <polygon points="14,7 34,7 40,15 40,33 34,41 14,41 8,33 8,15" fill={color} stroke={accent} strokeWidth="2" />
          <rect x="15" y="13" width="18" height="22" rx="2" fill="#fff" fillOpacity="0.14" stroke={accent} strokeWidth="1.5" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 5L29.7 17.3L43 18.9L33.2 28L35.6 41L24 34.4L12.4 41L14.8 28L5 18.9L18.3 17.3L24 5Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="5" fill="#fff" opacity="0.28" />
        </svg>
      );
    case 'bar':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="4" y="13" width="40" height="22" rx="5" fill="#18120a" stroke={color} strokeWidth="3.2" />
          <rect x="7.5" y="16.5" width="33" height="15" rx="2.5" stroke={accent} strokeWidth="1" opacity="0.55" />
          <text x="24" y="29" textAnchor="middle" fill={accent} fontSize="13.5" fontWeight="800" fontFamily="Cinzel, serif" letterSpacing="1.6">BAR</text>
        </svg>
      );
    case 'bell':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="7" r="3" fill={accent} />
          <path d="M24 8C16.5 8 12.5 13.5 12.5 21V29L7.5 34.5H40.5L35.5 29V21C35.5 13.5 31.5 8 24 8Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M17 17C17 13.5 19.5 12 22 12" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          <circle cx="24" cy="39" r="3.8" fill={accent} />
        </svg>
      );
    case 'cherry':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M15.5 27C16.5 16 23 11 29.5 8.5M32 28C31 19 29.5 13 29.5 8.5" stroke="#22c55e" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M29 9.5C34 7.5 39 10.5 39 15C34 16 30 14 29 9.5Z" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1" />
          <circle cx="15.5" cy="33" r="8.2" fill={color} stroke={accent} strokeWidth="1.8" />
          <circle cx="32.5" cy="34" r="7.8" fill={color} stroke={accent} strokeWidth="1.8" />
          <circle cx="13" cy="30" r="2.2" fill="#fff" opacity="0.7" />
          <circle cx="30" cy="31" r="2" fill="#fff" opacity="0.6" />
        </svg>
      );
    case 'strawberry':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M17 12L21 16L24 9L27 16L31 12L28 19H20L17 12Z" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1.2" />
          <path d="M12 20C12 15 36 15 36 20C36 31 28 41 24 42C20 41 12 31 12 20Z" fill={color} stroke={accent} strokeWidth="2" />
          <circle cx="19" cy="24" r="1.4" fill="#fde047" />
          <circle cx="29" cy="24" r="1.4" fill="#fde047" />
          <circle cx="24" cy="29" r="1.4" fill="#fde047" />
          <circle cx="20" cy="34" r="1.3" fill="#fde047" />
          <circle cx="28" cy="34" r="1.3" fill="#fde047" />
        </svg>
      );
    case 'melon':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M6 21C6 33 14 41 24 41C34 41 42 33 42 21H6Z" fill={color} stroke="#bbf7d0" strokeWidth="2" />
          <path d="M10 21C10 30 16.5 36.5 24 36.5C31.5 36.5 38 30 38 21H10Z" fill={accent} />
          <circle cx="18" cy="27" r="1.7" fill="#18120a" />
          <circle cx="24" cy="30" r="1.7" fill="#18120a" />
          <circle cx="30" cy="27" r="1.7" fill="#18120a" />
          <circle cx="24" cy="24.5" r="1.5" fill="#18120a" />
        </svg>
      );
    case 'grapes':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 7C24 7 29 5 33 9" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="18" cy="18" r="5.5" fill={color} stroke={accent} strokeWidth="1.4" />
          <circle cx="30" cy="18" r="5.5" fill={color} stroke={accent} strokeWidth="1.4" />
          <circle cx="24" cy="19" r="5.5" fill={color} stroke={accent} strokeWidth="1.4" />
          <circle cx="20" cy="27" r="5.5" fill={color} stroke={accent} strokeWidth="1.4" />
          <circle cx="28" cy="27" r="5.5" fill={color} stroke={accent} strokeWidth="1.4" />
          <circle cx="24" cy="35" r="5.5" fill={color} stroke={accent} strokeWidth="1.4" />
        </svg>
      );
    case 'orange':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 9C28 7 32 9 32 12C28 13 25 12 24 9Z" fill="#22c55e" />
          <circle cx="24" cy="26" r="14.5" fill={color} stroke={accent} strokeWidth="2" />
          <path d="M16 20C17.5 17 20 15.5 23 15" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
        </svg>
      );
    case 'lemon':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <ellipse cx="24" cy="25" rx="16" ry="12" transform="rotate(-18 24 25)" fill={color} stroke={accent} strokeWidth="2" />
          <circle cx="9.5" cy="30" r="3" fill={color} />
          <circle cx="38.5" cy="20" r="3" fill={color} />
          <path d="M15 21C19 17 26 15.5 31 17" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case 'clover':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="18" cy="18" r="7" fill={color} stroke={accent} strokeWidth="1.5" />
          <circle cx="30" cy="18" r="7" fill={color} stroke={accent} strokeWidth="1.5" />
          <circle cx="18" cy="29" r="7" fill={color} stroke={accent} strokeWidth="1.5" />
          <circle cx="30" cy="29" r="7" fill={color} stroke={accent} strokeWidth="1.5" />
          <path d="M24 31C24 37 22 40 19 42" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'coin':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="16.5" fill={color} stroke={accent} strokeWidth="2.6" />
          <circle cx="24" cy="24" r="11" stroke="#18120a" strokeWidth="1.6" strokeDasharray="3.2 2.2" opacity="0.6" />
          <text x="24" y="29" textAnchor="middle" fill="#1b1407" fontSize="14.5" fontWeight="800" fontFamily="Cinzel, serif">B</text>
        </svg>
      );
    case 'pharaoh':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M12 16C12 8.5 36 8.5 36 16L42 38L33 40L30 33H18L15 40L6 38L12 16Z" fill={color} stroke={accent} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9 22H16M32 22H39M8 29H15M33 29H40" stroke={accent} strokeWidth="2" />
          <path d="M18 16H30L29 30C29 32.5 19 32.5 19 30L18 16Z" fill="#fde68a" stroke="#78350f" strokeWidth="1.4" />
          <path d="M20 22H23M25 22H28M24 27V39" stroke="#1e3a8a" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'anubis':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M15 6L20 19H12L15 6Z" fill={color} stroke={accent} strokeWidth="1.6" />
          <path d="M33 6L28 19H36L33 6Z" fill={color} stroke={accent} strokeWidth="1.6" />
          <path d="M13 19H35L32 36L24 41L16 36L13 19Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="19" cy="24" r="2.2" fill={accent} />
          <circle cx="29" cy="24" r="2.2" fill={accent} />
          <path d="M21 31H27L24 34L21 31Z" fill={accent} />
          <path d="M14 39H34" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'dragon':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M8 12L17 18L24 7L31 18L40 12L36 29L29 39H19L12 29L8 12Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M15 22L21 24M33 22L27 24" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="19" cy="25" r="2" fill="#fff" />
          <circle cx="29" cy="25" r="2" fill="#fff" />
          <path d="M19 32L24 36L29 32" stroke="#180807" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'tiger':
    case 'lion':
    case 'buffalo':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          {glyph === 'buffalo' ? (
            <>
              <path d="M6 17C8 10 14 9 18 14M42 17C40 10 34 9 30 14" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
              <path d="M12 18C12 12 36 12 36 18L34 35L24 41L14 35L12 18Z" fill={color} stroke={accent} strokeWidth="2" />
            </>
          ) : (
            <>
              <circle cx="13" cy="14" r="5" fill={color} stroke={accent} strokeWidth="1.6" />
              <circle cx="35" cy="14" r="5" fill={color} stroke={accent} strokeWidth="1.6" />
              <circle cx="24" cy="26" r="14.5" fill={color} stroke={accent} strokeWidth="2" />
            </>
          )}
          <circle cx="19" cy="23" r="2.2" fill="#111" />
          <circle cx="29" cy="23" r="2.2" fill="#111" />
          <path d="M21 29H27L24 32.5L21 29Z" fill={accent} />
          <path d="M24 14V18M17 17L19 20M31 17L29 20" stroke="#111" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'eagle':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M4 18C10 13 18 14 24 21C30 14 38 13 44 18L37 26L24 37L11 26L4 18Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="24" cy="17" r="5.5" fill="#fff" stroke={color} strokeWidth="1.8" />
          <path d="M24 18L28 21L24 22L20 21L24 18Z" fill="#f59e0b" />
        </svg>
      );
    case 'cowboy':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M14 27L16 14C17 11 21 10 24 13C27 10 31 11 32 14L34 27H14Z" fill={color} stroke={accent} strokeWidth="2" />
          <path d="M5 27C11 31 37 31 43 27C41 34 33 36 24 36C15 36 7 34 5 27Z" fill={color} stroke={accent} strokeWidth="2" />
          <rect x="14" y="24" width="20" height="3.5" fill={accent} />
        </svg>
      );
    case 'horseshoe':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M14 39V22C14 14 18.5 9 24 9C29.5 9 34 14 34 22V39" stroke={color} strokeWidth="7" strokeLinecap="round" />
          <path d="M14 39V22C14 14 18.5 9 24 9C29.5 9 34 14 34 22V39" stroke={accent} strokeWidth="1.5" strokeDasharray="3 5" strokeLinecap="round" />
        </svg>
      );
    case 'bamboo':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="16" y="7" width="6" height="34" rx="2" fill={color} stroke={accent} strokeWidth="1.4" />
          <rect x="26" y="11" width="6" height="30" rx="2" fill={color} stroke={accent} strokeWidth="1.4" />
          <path d="M16 19H22M16 30H22M26 22H32M26 32H32" stroke={accent} strokeWidth="2" />
          <path d="M16 14C10 12 8 16 11 19M32 16C38 14 40 18 37 21" stroke="#4ade80" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'lantern':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <line x1="24" y1="5" x2="24" y2="11" stroke={accent} strokeWidth="2" />
          <rect x="18" y="11" width="12" height="4" rx="1.5" fill={accent} />
          <ellipse cx="24" cy="25" rx="12" ry="11" fill={color} stroke={accent} strokeWidth="2" />
          <path d="M18 15C16 20 16 30 18 35M30 15C32 20 32 30 30 35" stroke={accent} strokeWidth="1.3" opacity="0.7" />
          <rect x="18" y="34" width="12" height="4" rx="1.5" fill={accent} />
          <line x1="24" y1="38" x2="24" y2="44" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'fan':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 38L7 19C14 11 34 11 41 19L24 38Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 38L16 15M24 38V13M24 38L32 15" stroke={accent} strokeWidth="1.4" opacity="0.8" />
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="10.5" fill={color} stroke={accent} strokeWidth="2" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line key={deg} x1="24" y1="5.5" x2="24" y2="11" stroke={accent} strokeWidth="2.8" strokeLinecap="round" transform={`rotate(${deg} 24 24)`} />
          ))}
        </svg>
      );
    case 'ankh':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <ellipse cx="24" cy="15" rx="6.5" ry="8" stroke={color} strokeWidth="4.2" />
          <path d="M13 24H35M24 23V42" stroke={color} strokeWidth="4.2" strokeLinecap="round" />
          <path d="M14 24H34" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'scarab':
    case 'mask':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <ellipse cx="24" cy="26" rx="10" ry="13.5" fill={color} stroke={accent} strokeWidth="2" />
          <path d="M24 12.5V39.5M14 22H34" stroke="#062118" strokeWidth="1.8" />
          <path d="M9 17L15 21M39 17L33 21M8 31L14 29M40 31L34 29" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'eye':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M5 24C12 13.5 36 13.5 43 24C36 34.5 12 34.5 5 24Z" fill={color} stroke={accent} strokeWidth="2" />
          <circle cx="24" cy="24" r="6.2" fill="#0f172a" stroke={accent} strokeWidth="1.8" />
          <circle cx="24" cy="24" r="2.6" fill={accent} />
        </svg>
      );
    case 'pyramid':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <polygon points="24,7 43,39 5,39" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="24,7 43,39 24,39" fill="#000" opacity="0.24" />
          <path d="M16 22H32M11 31H37" stroke={accent} strokeWidth="1.2" opacity="0.55" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="9" y="7" width="30" height="34" rx="3.5" fill={color} stroke={accent} strokeWidth="2" />
          <path d="M15.5 7V41" stroke="#311042" strokeWidth="2.5" />
          <path d="M27.5 17L30 22L35.5 22.8L31.5 26.5L32.5 32L27.5 29L22.5 32L23.5 26.5L19.5 22.8L25 22L27.5 17Z" fill={accent} />
        </svg>
      );
    case 'chest':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M7 20C7 13.5 14 10 24 10C34 10 41 13.5 41 20V38H7V20Z" fill={color} stroke={accent} strokeWidth="2" />
          <line x1="7" y1="23" x2="41" y2="23" stroke={accent} strokeWidth="2.2" />
          <rect x="20.5" y="19.5" width="7" height="9" rx="1.8" fill={accent} />
        </svg>
      );
    case 'ship':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 8V29" stroke={accent} strokeWidth="2.6" />
          <path d="M24 9L38 19L24 25V9Z" fill={accent} opacity="0.92" />
          <path d="M24 12L12 22L24 25V12Z" fill={color} stroke={accent} strokeWidth="1.2" />
          <path d="M7 29H41L36 39H12L7 29Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'anchor':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="11" r="4" stroke={color} strokeWidth="2.8" />
          <path d="M24 15V39M16 20H32M10 29C11 36 17 39 24 39C31 39 37 36 38 29" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'vault':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="8" y="8" width="32" height="32" rx="5" fill={color} stroke={accent} strokeWidth="2.4" />
          <circle cx="24" cy="24" r="9" fill="#0f172a" stroke={accent} strokeWidth="2.2" />
          <path d="M24 16V32M16 24H32" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'neon':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <polygon points="24,6 42,24 24,42 6,24" fill="#0d1026" stroke={color} strokeWidth="2.8" />
          <polygon points="24,13 35,24 24,35 13,24" stroke={accent} strokeWidth="1.6" />
          <text x="24" y="28" textAnchor="middle" fill={accent} fontSize="10" fontWeight="800" fontFamily="Cinzel, serif">VIP</text>
        </svg>
      );
    case 'compass':
    case 'wheel':
    case 'watch':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="15.5" fill="#111626" stroke={color} strokeWidth="3.2" />
          <circle cx="24" cy="24" r="3.2" fill={accent} />
          <path d="M24 10L28 24L24 38L20 24L24 10Z" fill={color} stroke={accent} strokeWidth="1.2" />
        </svg>
      );
    case 'key':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="16" cy="24" r="8" stroke={color} strokeWidth="3.5" />
          <path d="M24 24H41M34 24V31M39 24V29" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'scroll':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="11" y="10" width="26" height="28" rx="4" fill={color} stroke={accent} strokeWidth="2" />
          <path d="M16 18H32M16 24H32M16 30H26" stroke="#1f1407" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 6L39 12V24C39 33 32 39 24 42C16 39 9 33 9 24V12L24 6Z" fill={color} stroke={accent} strokeWidth="2.2" />
          <path d="M24 13V35M16 23H32" stroke={accent} strokeWidth="2" opacity="0.65" />
        </svg>
      );
    case 'ring':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="28" r="12" stroke={color} strokeWidth="4.2" />
          <polygon points="18.5,9 29.5,9 33.5,15 24,20.5 14.5,15" fill={accent} stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'trophy':
    case 'chalice':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M13 9H35V22C35 28.5 29.5 32 24 32C18.5 32 13 28.5 13 22V9Z" fill={color} stroke={accent} strokeWidth="2" />
          <path d="M24 32V40M16 40H32" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'rocket':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 5C30.5 11.5 32.5 22 30.5 33H17.5C15.5 22 17.5 11.5 24 5Z" fill={color} stroke={accent} strokeWidth="2" />
          <circle cx="24" cy="19" r="3.6" fill={accent} />
          <path d="M17.5 28L10 35.5L17.5 33.5M30.5 28L38 35.5L30.5 33.5M21 34L24 43L27 34" fill="#f97316" />
        </svg>
      );
    case 'planet':
    case 'orb':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="11" fill={color} stroke={accent} strokeWidth="2" />
          <ellipse cx="24" cy="24" rx="20.5" ry="6.2" stroke={accent} strokeWidth="2.4" transform="rotate(-18 24 24)" />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M27.5 5L10.5 27H23L19.5 43L37.5 21H25L27.5 5Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 5C29 14 37 18 37 28C37 36 31 42 24 42C17 42 11 36 11 28C11 22 14 17 17 15C17 19 20 20 21 20C20 14 21 9 24 5Z" fill={color} stroke={accent} strokeWidth="2" />
          <path d="M24 23C27 27 29 29 29 33C29 36.5 26.8 39 24 39C21.2 39 19 36.5 19 33C19 29 21 27 24 23Z" fill={accent} />
        </svg>
      );
    case 'spade':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 6.5C24 6.5 8.5 19 8.5 28C8.5 33 12.5 36.5 17 36.5C19.5 36.5 21.5 35 22.5 33.2L20 41H28L25.5 33.2C26.5 35 28.5 36.5 31 36.5C35.5 36.5 39.5 33 39.5 28C39.5 19 24 6.5 24 6.5Z" fill={color} stroke={accent} strokeWidth="1.9" strokeLinejoin="round" />
        </svg>
      );
    case 'joker':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M8 29C9 18 13.5 10.5 18 18C22 9.5 26 9.5 30 18C34.5 10.5 39 18 40 29H8Z" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <rect x="10.5" y="31" width="27" height="6.5" rx="3" fill={accent} />
          <circle cx="8" cy="14" r="3.2" fill={accent} />
          <circle cx="24" cy="8.5" r="3.2" fill={accent} />
          <circle cx="40" cy="14" r="3.2" fill={accent} />
        </svg>
      );
    case 'dice':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="8.5" y="8.5" width="31" height="31" rx="6.5" fill={color} stroke={accent} strokeWidth="2.2" />
          <circle cx="17" cy="17" r="2.8" fill="#0c1020" />
          <circle cx="31" cy="17" r="2.8" fill="#0c1020" />
          <circle cx="24" cy="24" r="2.8" fill="#0c1020" />
          <circle cx="17" cy="31" r="2.8" fill="#0c1020" />
          <circle cx="31" cy="31" r="2.8" fill="#0c1020" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <polygon points="24,6 40,16 40,32 24,42 8,32 8,16" fill={color} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="6" fill={accent} />
        </svg>
      );
  }
}

export function UserAvatar({
  avatarUrl,
  username,
  size = 'md',
}: {
  avatarUrl: string;
  username: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'sm' ? 'w-8 h-8 text-xs' : size === 'lg' ? 'w-16 h-16 text-lg' : 'w-10 h-10 text-sm';

  if (avatarUrl.startsWith('preset:')) {
    const presetId = avatarUrl.slice(7);
    const preset = PRESET_AVATARS.find((p) => p.id === presetId) ?? PRESET_AVATARS[0];
    return (
      <div
        className={`${sizeClass} rounded-full bg-gradient-to-br ${preset.bg} flex items-center justify-center border border-[#f5c542]/45 shrink-0 shadow-md`}
        title={username}
      >
        <SlotGlyph glyph={preset.glyph} color="#fff4c4" accent="#f5c542" className="w-3/5 h-3/5" />
      </div>
    );
  }

  if (avatarUrl.startsWith('https://')) {
    return (
      <img
        src={avatarUrl}
        alt={username}
        referrerPolicy="no-referrer"
        className={`${sizeClass} rounded-full object-cover border border-[#f5c542]/45 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-[#7c3aed] to-[#1e1b4b] flex items-center justify-center border border-[#f5c542]/40 font-display font-bold text-[#fff3c4] shrink-0`}
    >
      {username.slice(0, 1).toUpperCase()}
    </div>
  );
}
