/**
 * @jest-environment jsdom
 */
import { render, screen, waitFor } from "@testing-library/react";
import { DashboardProvider, useDashboard } from "@/components/DashboardContext";
import { act } from "react";

// Mock next/navigation's useSearchParams so DashboardProvider can run outside
// the Next.js router. Returns an empty URLSearchParams so the URL-init effect
// does not override the initialRootId prop or any URL rootId.
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

describe("DashboardProvider rootId sync", () => {
  it("initializes rootId from initialRootId prop", async () => {
    function TestComponent() {
      const { rootId } = useDashboard();
      return <div data-testid="root-id">{rootId ?? "null"}</div>;
    }

    render(
      <DashboardProvider initialRootId="root-123">
        <TestComponent />
      </DashboardProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("root-id").textContent).toBe("root-123");
    });
  });

  it("does not override rootId when initialRootId changes after user sets root", async () => {
    function TestComponent() {
      const { rootId, setRootId } = useDashboard();
      return (
        <div>
          <span data-testid="root-id">{rootId ?? "null"}</span>
          <button onClick={() => setRootId("user-choice")}>Set</button>
        </div>
      );
    }

    const { rerender } = render(
      <DashboardProvider initialRootId="initial-root">
        <TestComponent />
      </DashboardProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("root-id").textContent).toBe("initial-root");
    });

    // User sets rootId
    act(() => {
      screen.getByText("Set").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("root-id").textContent).toBe("user-choice");
    });

    // Re-render with different initialRootId
    rerender(
      <DashboardProvider initialRootId="new-initial-root">
        <TestComponent />
      </DashboardProvider>
    );

    // Should NOT override user choice
    await waitFor(() => {
      expect(screen.getByTestId("root-id").textContent).toBe("user-choice");
    });
  });
});