/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import { GraveStatusBadge } from "@/components/graves/GraveStatusBadge";
import { __setLocaleForTest } from "@/__tests__/mocks/next-intl";

describe("GraveStatusBadge", () => {
  it.each([
    ["vi", "Đã xây mộ"],
    ["en", "Grave built"],
    ["zh", "已建墓"],
  ] as const)("renders the grave status in %s", (locale, label) => {
    __setLocaleForTest(locale);

    render(<GraveStatusBadge status="has_grave" />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
