export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#f59e0b" />
        <path d="M8 23V12l8-5 8 5v11h-5v-6h-6v6z" fill="#0f172a" />
      </svg>
      <span>
        In<span className="text-amber-500">trades</span>
      </span>
    </span>
  );
}
