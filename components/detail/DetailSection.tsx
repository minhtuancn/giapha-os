import React from 'react';

interface DetailSectionProps {
  title: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  description?: string;
  className?: string;
  actions?: React.ReactNode;
}

export const DetailSection: React.FC<DetailSectionProps> = ({
  title,
  children,
  icon,
  description,
  className = '',
  actions,
}) => {
  return (
    <section className={`mb-10 last:mb-0 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          {icon && <span className="text-indigo-600 dark:text-indigo-400">{icon}</span>}
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {title}
          </h2>
        </div>
        {actions && <div>{actions}</div>}
      </div>
      {description && (
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 -mt-3">
          {description}
        </p>
      )}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden">
        {children}
      </div>
    </section>
  );
};
