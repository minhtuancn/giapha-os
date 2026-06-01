/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import KinshipFinder from "@/components/KinshipFinder";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn() }),
  usePathname: () => "/kinship",
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("@/utils/kinshipHelpers", () => ({
  computeKinship: jest.fn(() => ({
    aCallsB: "Cháu",
    bCallsA: "Bác",
    description: "A là cháu của B",
    path: [{ id: "1", full_name: "A" }, { id: "2", full_name: "B" }],
    pathLabels: [],
  })),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) =>
    React.createElement("img", props),
}));

jest.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: React.PropsWithChildren) =>
    React.createElement(React.Fragment, null, children),
  motion: {
    div: ({ children, ...props }: React.PropsWithChildren) =>
      React.createElement("div", props, children),
  },
}));

jest.mock("@/components/DefaultAvatar", () => ({
  __esModule: true,
  default: () => React.createElement("div", { "data-testid": "default-avatar" }),
}));

jest.mock("@/components/GenderIcons", () => ({
  MaleIcon: () => React.createElement("svg", { "data-testid": "male-icon" }),
  FemaleIcon: () => React.createElement("svg", { "data-testid": "female-icon" }),
}));

const mockPersons = [
  { id: "1", full_name: "Nguyễn Văn A", gender: "male", generation: 1, birth_year: 1990, avatar_url: null, birth_order: null, is_in_law: false },
  { id: "2", full_name: "Nguyễn Văn B", gender: "male", generation: 0, birth_year: 1960, avatar_url: null, birth_order: null, is_in_law: false },
];

const mockRelationships = [
  { id: "r1", person_a_id: "2", person_b_id: "1", type: "biological_child", person_a: "2", person_b: "1" },
];

describe("KinshipFinder", () => {
  it("renders person selectors", () => {
    render(<KinshipFinder persons={mockPersons as any} relationships={mockRelationships as any} />);
    expect(screen.getByText(/Thành viên A/i)).toBeInTheDocument();
  });

  it("renders the swap button", () => {
    render(<KinshipFinder persons={mockPersons as any} relationships={mockRelationships as any} />);
    expect(screen.getByTitle("Đổi chỗ")).toBeInTheDocument();
  });

  it("shows placeholder text when no person selected", () => {
    render(<KinshipFinder persons={mockPersons as any} relationships={mockRelationships as any} />);
    expect(screen.getAllByText("Chọn thành viên...").length).toBe(2);
  });
});
