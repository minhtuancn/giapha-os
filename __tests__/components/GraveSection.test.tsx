/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import GraveSection from "@/components/graves/GraveSection";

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

jest.mock("@/components/graves/GraveOcrDialog", () => ({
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

  it("labels the grave edit and delete icon buttons", () => {
    render(<GraveSection {...props} initialRecord={{
      id: "grave-1",
      person_id: "person-1",
      grave_status: "has_grave",
      remains_status: "unknown",
      burial_type: null,
      grave_type: null,
      cemetery_name: null,
      cemetery_address: null,
      gps_lat: null,
      gps_lng: null,
      cause_of_death: null,
      epitaph: null,
      caretaker_person_id: null,
      branch_head_person_id: null,
      panorama_url: null,
      public_memorial: false,
      is_prepared: false,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    }} role="editor" />);

    expect(screen.getByRole("button", { name: "edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "delete" })).toBeInTheDocument();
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

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalled();
      const lastCall = (global.fetch as jest.Mock).mock.lastCall;
      expect(lastCall[0]).toBe("/api/v1/persons/person-1");
      expect(lastCall[1].method).toBe("PATCH");
      expect(lastCall[1].credentials).toBe("same-origin");
      expect(JSON.parse(lastCall[1].body)).toEqual({ full_name: "Nguyễn Văn An" });
      expect(lastCall[1].headers.get("content-type")).toBe("application/json");
    });
    expect(upsertGraveRecord).not.toHaveBeenCalled();
  });
});
