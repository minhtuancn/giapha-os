import React from 'react';

export const DetailSkeleton: React.FC = () => {
  return (
    <div className="animate-pulse">
      {/* Header Skeleton */}
      <div className="flex items-center gap-4 pb-6 border-b border-gray-200 dark:border-gray-800 mb-6">
        <div className="w-8 h-8 bg-gray-200 dark:bg-gray-800 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="h-8 bg-gray-200 dark:bg-gray-800 rounded w-1/3" />
          <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-1/4" />
        </div>
      </div>

      {/* Content Section Skeleton */}
      {[1, 2].map((i) => (
        <div key={i} className="mb-10">
          <div className="h-6 bg-gray-200 dark:bg-gray-800 rounded w-48 mb-4" />
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden">
            {[1, 2, 3].map((j) => (
              <div
                key={j}
                className="py-4 px-6 border-b last:border-0 border-gray-100 dark:border-gray-800 flex gap-4"
              >
                <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-1/4" />
                <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/2" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
