"use client";
import ErrorBoundaryUI from "@/components/ErrorBoundaryUI";
export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorBoundaryUI {...props} />;
}
