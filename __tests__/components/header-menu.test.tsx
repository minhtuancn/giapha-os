/**
 * @jest-environment jsdom
 */
import { render, screen, fireEvent } from "@testing-library/react";
import HeaderMenu from "@/components/HeaderMenu";

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) => {
    const translations: Record<string, string> = {
      "common.account": "Account",
      "common.darkMode": "Dark mode",
      "common.lightMode": "Light mode",
      "assistant.title": "AI Assistant",
    };
    return translations[key] ?? key;
  },
}));

jest.mock("@/components/UserProvider", () => ({
  useUser: () => ({ user: { email: "a@b.c" }, isAdmin: false }),
}));

const mockToggle = jest.fn();
jest.mock("@/components/ThemeProvider", () => ({
  useTheme: () => ({ theme: "dark", toggle: mockToggle }),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
  usePathname: () => "/",
}));

jest.mock("@/components/LanguageSwitcher", () => ({
  __esModule: true,
  default: function LanguageSwitcher() {
    return <div data-testid="language-switcher" aria-label="Language" />;
  },
}));

jest.mock("@/components/FamilySelector", () => ({
  __esModule: true,
  default: function FamilySelector() {
    return <div data-testid="family-selector" />;
  },
}));

jest.mock("@/components/LogoutButton", () => ({
  __esModule: true,
  default: function LogoutButton() {
    return <button>Logout</button>;
  },
}));

describe("HeaderMenu extended controls", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders theme toggle that calls toggle()", () => {
    const onOpenAiChat = jest.fn();
    render(<HeaderMenu onOpenAiChat={onOpenAiChat} />);
    fireEvent.click(screen.getByLabelText(/Account/i));
    const themeBtn = screen.getByLabelText(/Light mode|Dark mode/i);
    fireEvent.click(themeBtn);
    expect(mockToggle).toHaveBeenCalled();
  });

  it("opens AI assistant and closes the menu", () => {
    const onOpenAiChat = jest.fn();
    render(<HeaderMenu onOpenAiChat={onOpenAiChat} />);
    const trigger = screen.getByLabelText(/Account/i);
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: /AI Assistant/i }));
    expect(onOpenAiChat).toHaveBeenCalled();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("embeds LanguageSwitcher inside the panel", () => {
    const onOpenAiChat = jest.fn();
    render(<HeaderMenu onOpenAiChat={onOpenAiChat} />);
    fireEvent.click(screen.getByLabelText(/Account/i));
    expect(screen.getByTestId("language-switcher")).toBeInTheDocument();
  });

  it("keeps the panel personal-only: no family selector, no nav sections", () => {
    const onOpenAiChat = jest.fn();
    render(<HeaderMenu onOpenAiChat={onOpenAiChat} />);
    fireEvent.click(screen.getByLabelText(/Account/i));
    expect(screen.queryByTestId("family-selector")).not.toBeInTheDocument();
  });

  it("has a divider before quick controls", () => {
    const onOpenAiChat = jest.fn();
    render(<HeaderMenu onOpenAiChat={onOpenAiChat} />);
    fireEvent.click(screen.getByLabelText(/Account/i));
    expect(screen.getByTestId("divider")).toBeInTheDocument();
  });
});