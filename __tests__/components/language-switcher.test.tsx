/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { __setLocaleForTest } from "@/__tests__/mocks/next-intl";

const refresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

describe("LanguageSwitcher", () => {
  beforeEach(() => {
    document.cookie = "NEXT_LOCALE=; path=/; max-age=0";
    jest.clearAllMocks();
  });

  it.each([
    ["vi", "Tiếng Việt"],
    ["en", "English"],
    ["zh", "漢字"],
  ] as const)("uses the request locale %s after a reload", (locale, label) => {
    __setLocaleForTest(locale);
    document.cookie = `NEXT_LOCALE=${locale}; path=/`;

    render(<LanguageSwitcher />);

    expect(screen.getByRole("button", { name: /ngôn ngữ|language|语言/i })).toHaveTextContent(label);
  });

  it("persists each selected locale and refreshes the current route", () => {
    __setLocaleForTest("vi");
    render(<LanguageSwitcher />);

    const trigger = screen.getByRole("button", { name: /ngôn ngữ/i });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "English" }));

    expect(document.cookie).toContain("NEXT_LOCALE=en");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveTextContent("English");

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "漢字" }));

    expect(document.cookie).toContain("NEXT_LOCALE=zh");
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(trigger).toHaveTextContent("漢字");
  });
});
