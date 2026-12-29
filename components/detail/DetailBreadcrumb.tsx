import { useTranslations } from "next-intl";
import React from 'react';
import Link from 'next/link';
import {CaretRight, House} from "@phosphor-icons/react/ssr";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface DetailBreadcrumbProps {
  items: BreadcrumbItem[];
}

export const DetailBreadcrumb: React.FC<DetailBreadcrumbProps> = ({ items }) => {
  const t = useTranslations("detailPage");
  return (
    <nav className="flex mb-6 overflow-x-auto whitespace-nowrap pb-2 no-scrollbar" aria-label="Breadcrumb">
      <ol className="inline-flex items-center space-x-1 md:space-x-3">
        <li className="inline-flex items-center">
          <Link
            href="/dashboard"
            className="inline-flex items-center text-sm font-medium text-stone-700 hover:text-teal-600 dark:text-stone-400 dark:hover:text-white"
          >
            <House weight="duotone" className="w-4 h-4 mr-2" />
            {t("home")}
          </Link>
        </li>
        {items.map((item, index) => (
          <li key={index}>
            <div className="flex items-center">
              <CaretRight weight="bold" className="w-4 h-4 text-stone-500 dark:text-stone-400 mx-1" />
              {item.href ? (
                <Link
                  href={item.href}
                  className="ml-1 text-sm font-medium text-stone-700 hover:text-teal-600 md:ml-2 dark:text-stone-400 dark:hover:text-white"
                >
                  {item.label}
                </Link>
              ) : (
                <span className="ml-1 text-sm font-medium text-stone-500 md:ml-2 dark:text-stone-500">
                  {item.label}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </nav>
  );
};
