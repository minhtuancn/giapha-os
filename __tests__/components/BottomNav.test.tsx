/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import BottomNav from "@/components/BottomNav";

jest.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) =>
    ({
      "nav.dashboard": "Trang chủ",
      "nav.tree": "Gia phả",
      "nav.feed": "Bảng tin",
      "dashboardWorkflow.headerMenu.gallery": "Ảnh",
      "common.menu": "Menu",
    })[key] ?? key,
}));

describe("BottomNav", () => {
  it("keeps daily destinations and moves members/events to Menu", () => {
    render(<BottomNav />);

    expect(screen.getByRole("link", { name: "Trang chủ" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("link", { name: "Gia phả" })).toHaveAttribute("href", "/dashboard/tree");
    expect(screen.getByRole("link", { name: "Bảng tin" })).toHaveAttribute("href", "/dashboard/feed");
    expect(screen.getByRole("link", { name: "Ảnh" })).toHaveAttribute("href", "/dashboard/gallery");
    expect(screen.queryByRole("link", { name: "Thành viên" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sự kiện" })).not.toBeInTheDocument();
  });
});
