export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#fbbf24" />
        <path d="M7 22.5h18M10 22.5V14l6-4.5 6 4.5v8.5" stroke="#0b1220" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M14.5 22.5v-4.5h3v4.5" fill="#0b1220" />
      </svg>
      <span className="text-[19px]">In<span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">trades</span></span>
    </span>
  );
}
