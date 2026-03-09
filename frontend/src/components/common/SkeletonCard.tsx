export function SkeletonCard() {
  return (
    <div
      className="animate-pulse rounded-xl border border-border-subtle bg-bg-surface p-5 space-y-3"
      aria-hidden="true"
    >
      <div className="h-4 bg-bg-subtle rounded w-1/3" />
      <div className="h-6 bg-bg-subtle rounded w-2/3" />
      <div className="h-4 bg-bg-subtle rounded w-1/2" />
      <div className="flex gap-2 pt-2">
        <div className="h-5 bg-bg-subtle rounded-full w-16" />
        <div className="h-5 bg-bg-subtle rounded-full w-14" />
      </div>
    </div>
  );
}
