export default function Loading() {
  return (
    <div className="p-6" role="status">
      Loading your workspace…
      <div className="mt-4 h-44 animate-pulse rounded-xl bg-surface" />
    </div>
  );
}
