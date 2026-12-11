export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[var(--mf-radius-sm)] bg-[var(--mf-bg-3)] ${className}`}
    />
  );
}
