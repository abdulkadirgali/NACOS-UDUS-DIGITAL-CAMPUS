import { useEffect, useState } from 'react';

export default function SkeletonLoader({ count = 3, className = '' }) {
  const [items, setItems] = useState(Array.from({ length: count }, (_, i) => i));

  useEffect(() => {
    setItems(Array.from({ length: count }, (_, i) => i));
  }, [count]);

  return (
    <div className={className}>
      {items.map((i) => (
        <div key={i} className="mb-4">
          <div className="skeleton-text h-4 w-3/4 mb-2" />
          <div className="skeleton-text h-4 w-full mb-2" />
          <div className="skeleton-text h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="card min-h-[200px]">
      <div className="skeleton-circle h-12 w-12 mb-4" />
      <div className="skeleton-text h-6 w-3/4 mb-3" />
      <div className="skeleton-text h-4 w-full mb-2" />
      <div className="skeleton-text h-4 w-2/3" />
    </div>
  );
}

export function SkeletonList({ count = 5 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-start gap-4">
          <div className="skeleton-circle h-10 w-10 flex-shrink-0" />
          <div className="space-y-2">
            <div className="skeleton-text h-4 w-3/4" />
            <div className="skeleton-text h-4 w-full" />
            <div className="skeleton-text h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}