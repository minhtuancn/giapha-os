/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import AppShell from "@/components/AppShell";
import { getProfile, getUser } from "@/utils/auth/queries";

jest.mock("@/utils/auth/queries", () => ({
  getUser: jest.fn(),
  getProfile: jest.fn(),
}));

jest.mock("@/utils/auth/family-access", () => ({
  getActiveFamilyId: jest.fn().mockResolvedValue("family-1"),
  getFamilyPermissions: jest.fn().mockResolvedValue({ role: null, canEdit: false, isAdmin: false }),
}));

const mockLogout = jest.fn();
const mockHasValidToken = jest.fn(() => true);

jest.mock("@/hooks/useJWT", () => ({
  useJWT: () => ({
    logout: mockLogout,
    hasSession: mockHasValidToken,
    isLoading: false,
  }),
}));

// The assistant beside the layouts has its own tests in the browser.
jest.mock("@/components/assistant/AssistantPanel", () => ({ __esModule: true, default: () => null }));

jest.mock("@/components/TopNav", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { useUser } = jest.requireActual<typeof import("@/components/UserProvider")>(
    "@/components/UserProvider",
  );

  function AuthenticatedNav() {
    const { isAdmin, profile, user } = useUser();
    return React.createElement(
      "div",
      { "data-testid": "authenticated-nav" },
      `${user?.email}|${profile?.role ?? "none"}|${String(isAdmin)}`,
    );
  }

  return function TopNav({ user }: { user: { email: string } | null }) {
    return user
      ? React.createElement(AuthenticatedNav)
      : React.createElement("div", { "data-testid": "guest-nav" });
  };
});

const mockedGetUser = jest.mocked(getUser);
const mockedGetProfile = jest.mocked(getProfile);
const user = { id: "user-1", email: "member@example.com" };

async function renderAppShell() {
  render(await AppShell({ children: <div>Dashboard content</div> }));
}

describe("AppShell", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("provides the authenticated header with the current user and profile", async () => {
    mockedGetUser.mockResolvedValue(user);
    mockedGetProfile.mockResolvedValue({ id: user.id, role: "admin" } as never);

    await renderAppShell();

    expect(mockedGetProfile).toHaveBeenCalledWith(user.id);
    expect(screen.getByTestId("authenticated-nav")).toHaveTextContent(
      "member@example.com|admin|true",
    );
  });

  it("renders an authenticated header without admin access when the profile is missing", async () => {
    mockedGetUser.mockResolvedValue(user);
    mockedGetProfile.mockResolvedValue(null);

    await renderAppShell();

    expect(screen.getByTestId("authenticated-nav")).toHaveTextContent(
      "member@example.com|none|false",
    );
  });

  it("does not load a profile for guests", async () => {
    mockedGetUser.mockResolvedValue(null);

    await renderAppShell();

    expect(mockedGetProfile).not.toHaveBeenCalled();
    expect(screen.getByTestId("guest-nav")).toBeInTheDocument();
  });
});
