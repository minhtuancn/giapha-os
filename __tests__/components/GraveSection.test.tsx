/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import GraveSection from "@/components/GraveSection";

const upsertGraveRecord = jest.fn();

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

jest.mock("@/app/dashboard/members/[id]/grave/actions", () => ({
  upsertGraveRecord: (...args: unknown[]) => upsertGraveRecord(...args),
  deleteGraveRecord: jest.fn(),
  getGraveEvents: jest.fn().mockResolvedValue([]),
  deleteGraveEvent: jest.fn(),
}));

jest.mock("@/components/GraveOcrDialog", () => ({
  __esModule: true,
  default: ({ onApply }: { onApply: (draft: { fullName?: string; cemetery?: string; section?: string; plot?: string }) => void }) => (
    <button type="button" onClick={() => onApply({ fullName: "Nguyễn Văn An", cemetery: "Nghĩa trang", section: "Khu A", plot: "Lô 1" })}>
      apply OCR draft
    </button>
  ),
}));

const props = {
  personId: "person-1",
  initialRecord: null,
  persons: [],
};

describe("GraveSection OCR access", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(["admin", "editor"] as const)("shows the OCR action for %s", (role) => {
    render(<GraveSection {...props} role={role} />);

    expect(screen.getByRole("button", { name: "scanAction" })).toBeInTheDocument();
  });

  it("does not show the OCR action for a member", () => {
    render(<GraveSection {...props} role="member" />);

    expect(screen.queryByRole("button", { name: "scanAction" })).not.toBeInTheDocument();
  });

  it("keeps reviewed person fields visible until an editor explicitly confirms their application", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true });
    render(<GraveSection {...props} role="editor" />);

    fireEvent.click(screen.getByRole("button", { name: "scanAction" }));
    fireEvent.click(screen.getByRole("button", { name: "apply OCR draft" }));

    expect(screen.getByDisplayValue("Nghĩa trang")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Khu A, Lô 1")).toBeInTheDocument();
    expect(document.querySelector("textarea")).toHaveValue("");
    expect(screen.getByText("fullName: Nguyễn Văn An")).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "applyPersonDraft" }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/api/v1/persons/person-1", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ full_name: "Nguyễn Văn An" }),
    }));
    expect(upsertGraveRecord).not.toHaveBeenCalled();
  });
});
