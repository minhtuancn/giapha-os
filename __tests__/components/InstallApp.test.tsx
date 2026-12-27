/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import InstallApp from "@/components/InstallApp";

jest.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

const setAgent = (value: string) => Object.defineProperty(navigator, "userAgent", { value, configurable: true });
const setStandalone = (matches: boolean) => {
  window.matchMedia = jest.fn().mockReturnValue({ matches }) as never;
};

describe("InstallApp", () => {
  beforeEach(() => {
    localStorage.clear();
    delete window.installPrompt;
    setAgent("Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile");
    setStandalone(false);
  });

  it("stays away when the browser cannot install the app", () => {
    const { container } = render(<InstallApp />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens the browser's own dialog, also when the offer came before the page was ready", async () => {
    const prompt = jest.fn().mockResolvedValue({ outcome: "accepted" });
    window.installPrompt = { prompt };
    render(<InstallApp />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "action" })));
    expect(prompt).toHaveBeenCalled();
    // The browser allows each offer to be used once.
    expect(screen.queryByRole("button", { name: "action" })).toBeNull();
  });

  it("explains the steps on an iPhone, which has no install dialog", () => {
    setAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1");
    render(<InstallApp />);
    expect(screen.getByText("iosSteps")).toBeInTheDocument();
  });

  it("stays away inside the installed app", () => {
    setAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1");
    setStandalone(true);
    const { container } = render(<InstallApp />);
    expect(container).toBeEmptyDOMElement();
  });

  it("remembers being dismissed on the home page, but stays in the preferences", () => {
    window.installPrompt = { prompt: jest.fn() };
    const { unmount } = render(<InstallApp dismissible />);
    fireEvent.click(screen.getByRole("button", { name: "dismiss" }));
    expect(screen.queryByText("title")).toBeNull();
    unmount();
    const home = render(<InstallApp dismissible />);
    expect(home.container).toBeEmptyDOMElement();
    home.unmount();
    render(<InstallApp />);
    expect(screen.getByText("title")).toBeInTheDocument();
  });
});
