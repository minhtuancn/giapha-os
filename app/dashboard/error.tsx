"use client";
import ErrorBoundaryUI from "@/components/ErrorBoundaryUI";
export default function DashboardError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorBoundaryUI {...props} />;
}
