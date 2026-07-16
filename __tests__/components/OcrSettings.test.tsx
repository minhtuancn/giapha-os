/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import OcrSettings from "@/components/OcrSettings";

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

describe("OcrSettings", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ configured: true, provider: "tesseract", is_active: true }),
    });
  });

  it("does not render settings for a non-admin role", () => {
    render(<OcrSettings role="editor" />);

    expect(screen.queryByRole("heading", { name: "config" })).not.toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("stages configuration changes and sends them only after Save", async () => {
    render(<OcrSettings role="admin" />);
    await screen.findByRole("heading", { name: "config" });

    fireEvent.change(screen.getByLabelText("provider"), { target: { value: "google-vision" } });
    fireEvent.change(screen.getByLabelText("apiKey"), { target: { value: "new-api-key" } });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/api/v1/ocr/config", expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ provider: "google-vision", api_key: "new-api-key", is_active: true }),
    })));
  });
});
