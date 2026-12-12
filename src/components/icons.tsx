// Inline versions of Design/assets/*.svg
export function Logo() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <rect x="2" y="2" width="36" height="32" rx="10" fill="#0F766E" />
      <path d="M12 34 L12 39 L19 34 Z" fill="#0F766E" />
      <path d="M15.5 14.5a4.5 4.5 0 1 1 6.3 4.1c-1.2.6-1.8 1.4-1.8 2.6v.8" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="20" cy="26.5" r="1.7" fill="#FFFFFF" />
    </svg>
  );
}

export function Star({ size = 16, color = "#C99A06" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9z" fill={color} />
    </svg>
  );
}

export function Flame() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2c1 3.5 5 5.5 5 10.5A5 5 0 0 1 7 12.5c0-2 1-3.5 2-4.5.3 1.8 1.2 2.8 2.3 3.2C11 8.5 11.3 5 12 2z" fill="#D9601A" />
    </svg>
  );
}

export function Send() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5" />
      <path d="M5 12l7-7 7 7" />
    </svg>
  );
}
