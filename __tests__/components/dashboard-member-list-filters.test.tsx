/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import DashboardMemberList from "@/components/DashboardMemberList";

let mockSearchParams = new URLSearchParams();

jest.mock("@/app/actions/member", () => ({
  bulkDeleteMembers: jest.fn(),
}));

jest.mock("next-intl", () => ({
  useTranslations: (namespace: string) => (key: string, options?: { count?: number }) => {
    const translations: Record<string, string> = {
      "dashboardWorkflow.filters": "Filters",
      "dashboardWorkflow.showFilters": "Show filters",
      "dashboardWorkflow.hideFilters": "Hide filters",
      "dashboardWorkflow.activeFilters": `${options?.count ?? 0} filters`,
      "dashboardWorkflow.resetFilters": "Reset",
      "dashboardWorkflow.memberSearch": "Search members",
      "dashboardWorkflow.memberSearchPlaceholder": "Search",
      "dashboardWorkflow.birthYearFrom": "Birth year from",
      "dashboardWorkflow.birthYearTo": "Birth year to",
      "dashboardWorkflow.birthYearStart": "From",
      "dashboardWorkflow.to": "To",
      "dashboardWorkflow.allBranches": "All branches",
      "dashboardWorkflow.unassignedBranch": "Unassigned branch",
      "dashboardWorkflow.allGenerations": "All generations",
      "common.all": "All",
      "stats.person": "members",
    };
    return translations[`${namespace}.${key}`] ?? key;
  },
}));

jest.mock("@/components/DashboardContext", () => ({
  useDashboard: () => ({
    setShowCreateMember: jest.fn(),
    verticalName: false,
    setVerticalName: jest.fn(),
  }),
}));

jest.mock("@/components/UserProvider", () => ({
  useUser: () => ({ isAdmin: false, family: { canEdit: false, isAdmin: false } }),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }),
  useSearchParams: () => mockSearchParams,
}));

jest.mock("@/components/PrintMemberList", () => ({
  __esModule: true,
  default: function PrintMemberList() {
    return null;
  },
}));

jest.mock("@/components/PersonCard", () => ({
  __esModule: true,
  default: function PersonCard() {
    return null;
  },
}));

describe("DashboardMemberList mobile filters", () => {
  it("hides advanced filters by default and toggles them", () => {
    render(<DashboardMemberList initialPersons={[]} branches={[]} />);

    const toggle = screen.getByRole("button", { name: /Show filters/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("advanced-filters")).toHaveClass("hidden");

    fireEvent.click(toggle);

    expect(toggle).toHaveAccessibleName(/Hide filters/i);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("advanced-filters")).not.toHaveClass("hidden");
  });

  it("shows an active filter count badge for URL filters", () => {
    mockSearchParams = new URLSearchParams("filter=male&ymin=1900");

    render(<DashboardMemberList initialPersons={[]} branches={[]} />);

    expect(screen.getByRole("button", { name: /Show filters/i })).toHaveTextContent("2");
  });

  afterEach(() => {
    mockSearchParams = new URLSearchParams();
  });
});
