/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import BottomNav from "@/components/BottomNav";

jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard/cemetery-map" }));
jest.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

describe("BottomNav", () => {
  it("holds the four areas used most and marks the current one", () => {
    render(<BottomNav />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/dashboard",
      "/dashboard/tree",
      "/dashboard/graves",
      "/dashboard/events",
    ]);
    expect(screen.getByRole("link", { current: "page" })).toHaveAttribute("href", "/dashboard/graves");
  });

  it("opens the menu", () => {
    const open = jest.fn();
    window.addEventListener("giapha:open-mobile-sidebar", open);
    render(<BottomNav />);
    fireEvent.click(screen.getByRole("button", { name: "common.menu" }));
    expect(open).toHaveBeenCalledTimes(1);
  });
});
