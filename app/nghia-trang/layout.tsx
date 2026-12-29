import type { ReactNode } from "react";

export default function SharedCemeteriesLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">{children}</div>;
}
