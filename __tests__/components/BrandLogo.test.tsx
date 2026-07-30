/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import BrandLogo from "@/components/BrandLogo";

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) =>
    React.createElement("img", props),
}));

describe("BrandLogo", () => {
  it.each(["public", "dashboard", "compact"] as const)(
    "renders the %s variant as an accessible home link with the canonical icon",
    (variant) => {
      const { container } = render(<BrandLogo variant={variant} />);

      const link = screen.getByRole("link", { name: "Gia Phả OS" });
      const image = container.querySelector('img[src="/icon.png"]');

      expect(link).toHaveAttribute("href", "/");
      expect(link).toHaveClass("min-h-[44px]", "min-w-[44px]");
      expect(image).toHaveAttribute("alt", "Biểu trưng Gia Phả OS");
      expect(image).toHaveAttribute("width", "32");
      expect(image).toHaveAttribute("height", "32");
    },
  );

  it("keeps the compact variant icon-only while retaining the link name", () => {
    render(<BrandLogo variant="compact" />);

    expect(screen.getByRole("link", { name: "Gia Phả OS" })).toBeInTheDocument();
    expect(screen.queryByText("Gia Phả OS")).not.toBeInTheDocument();
  });

  it("uses the shared primitive in every top-level header without residual competing branding", () => {
    const topNav = readFileSync(resolve(process.cwd(), "components/TopNav.tsx"), "utf8");

    expect(topNav).toMatch(/<BrandLogo/);
    expect(topNav).not.toContain("TreeDeciduous");
    expect(topNav).not.toMatch(/<Image[\s\S]*src="\/icon\.png"/);
  });
});
