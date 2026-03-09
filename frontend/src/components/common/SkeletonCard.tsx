export function SkeletonCard() {
  return (
    <div
      className="animate-pulse rounded-xl border border-gray-100 bg-white p-5 space-y-3"
      aria-hidden="true"
    >
      <div className="h-4 bg-gray-200 rounded w-1/3" />
      <div className="h-6 bg-gray-200 rounded w-2/3" />
      <div className="h-4 bg-gray-200 rounded w-1/2" />
      <div className="flex gap-2 pt-2">
        <div className="h-5 bg-gray-200 rounded-full w-16" />
        <div className="h-5 bg-gray-200 rounded-full w-14" />
      </div>
    </div>
  );
}
