/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import GraveOcrDialog from "@/components/graves/GraveOcrDialog";

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

describe("GraveOcrDialog", () => {
  const onClose = jest.fn();
  const onApply = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  it("renders an accessible dialog", () => {
    render(<GraveOcrDialog onClose={onClose} onApply={onApply} />);

    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("dialog")).toHaveClass("overscroll-contain");
    expect(screen.getByLabelText("close")).toBeInTheDocument();
  });

  it("traps focus, makes the background inert, restores opener focus, and preserves Escape", () => {
    const opener = document.createElement("button");
    opener.textContent = "Open OCR";
    document.body.appendChild(opener);
    opener.focus();

    const { unmount } = render(<GraveOcrDialog onClose={onClose} onApply={onApply} />);
    const closeButton = screen.getByLabelText("close");
    const scanButton = screen.getByRole("button", { name: "scan" });

    expect(closeButton).toHaveFocus();
    expect(opener).toHaveAttribute("inert", "");

    scanButton.focus();
    fireEvent.keyDown(scanButton, { key: "Tab" });
    expect(closeButton).toHaveFocus();

    closeButton.focus();
    fireEvent.keyDown(closeButton, { key: "Tab", shiftKey: true });
    expect(scanButton).toHaveFocus();

    fireEvent.keyDown(closeButton, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    expect(opener).not.toHaveAttribute("inert");
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it("preserves an initially inert background element after closing", () => {
    const background = document.createElement("div");
    background.setAttribute("inert", "");
    document.body.appendChild(background);

    const { unmount } = render(<GraveOcrDialog onClose={onClose} onApply={onApply} />);

    unmount();
    expect(background).toHaveAttribute("inert", "");
    background.remove();
  });

  it("validates the selected image before submitting", () => {
    render(<GraveOcrDialog onClose={onClose} onApply={onApply} />);

    fireEvent.change(screen.getByLabelText("image"), {
      target: { files: [new File(["not an image"], "marker.txt", { type: "text/plain" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "scan" }));

    expect(screen.getByRole("alert")).toHaveTextContent("invalidFile");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("lets a user choose an existing grave photo instead of uploading", async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ photos: [{ id: "photo-1", caption: "Bia mộ mặt trước" }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ rawText: "Nguyễn Văn An", suggested: {} }),
      });
    render(<GraveOcrDialog graveId="grave-1" onClose={onClose} onApply={onApply} />);

    expect(await screen.findByRole("option", { name: "Bia mộ mặt trước" })).toHaveValue("photo-1");
    fireEvent.change(screen.getByLabelText("existingPhoto"), { target: { value: "photo-1" } });
    fireEvent.click(screen.getByRole("button", { name: "scan" }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalled();
      const lastCall = (global.fetch as jest.Mock).mock.lastCall;
      expect(lastCall[0]).toBe("/api/v1/graves/ocr");
      expect(lastCall[1].method).toBe("POST");
      expect(JSON.parse(lastCall[1].body)).toEqual({ gravePhotoId: "photo-1" });
      expect(lastCall[1].headers.get("content-type")).toBe("application/json");
    });
  });

  it("renders OCR text and editable suggestions without applying them", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({
        rawText: "Nguyễn Văn An\nNghĩa trang Gia Định",
        suggested: { fullName: "Nguyễn Văn An", cemetery: "Nghĩa trang Gia Định" },
      }),
    });
    render(<GraveOcrDialog onClose={onClose} onApply={onApply} />);

    fireEvent.change(screen.getByLabelText("image"), {
      target: { files: [new File(["image"], "marker.jpg", { type: "image/jpeg" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "scan" }));

    expect(await screen.findByText((_, element) => element?.tagName === "PRE" && element.textContent === "Nguyễn Văn An\nNghĩa trang Gia Định")).toBeInTheDocument();
    expect(screen.getByLabelText("fullName")).toHaveValue("Nguyễn Văn An");
    expect(onApply).not.toHaveBeenCalled();
  });

  it("applies only the user-confirmed edited draft after the apply action", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ rawText: "Nguyễn Văn An", suggested: { fullName: "Nguyễn Văn An" } }),
    });
    render(<GraveOcrDialog onClose={onClose} onApply={onApply} />);

    fireEvent.change(screen.getByLabelText("image"), {
      target: { files: [new File(["image"], "marker.jpg", { type: "image/jpeg" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "scan" }));
    await screen.findByLabelText("fullName");
    fireEvent.change(screen.getByLabelText("fullName"), { target: { value: "Nguyễn Văn Bình" } });

    expect(onApply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "apply" }));

    await waitFor(() => expect(onApply).toHaveBeenCalledWith({ fullName: "Nguyễn Văn Bình" }));
  });
});
