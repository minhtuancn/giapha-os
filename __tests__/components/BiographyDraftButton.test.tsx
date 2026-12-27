/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import BiographyDraftButton from "@/components/BiographyDraftButton";
import { apiClient } from "@/utils/api/client";

jest.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}));
jest.mock("@/utils/api/client", () => ({ apiClient: { post: jest.fn() } }));

const mockPost = apiClient.post as jest.Mock;

describe("BiographyDraftButton", () => {
  beforeEach(() => mockPost.mockReset());

  it("hands the draft for this person to the form", async () => {
    mockPost.mockResolvedValue({ data: { biography: "A short life." }, status: 200 });
    const onDraft = jest.fn();
    render(<BiographyDraftButton personId="p1" onDraft={onDraft} />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(onDraft).toHaveBeenCalledWith("A short life."));
    expect(mockPost).toHaveBeenCalledWith("/api/v1/ai/biography", { personId: "p1", locale: "en" });
  });

  it.each([
    ["AI_NOT_CONFIGURED", "biographyDraftNoAi"],
    ["AI_ERROR", "biographyDraftError"],
  ])("explains a %s answer and leaves the text alone", async (code, message) => {
    mockPost.mockResolvedValue({ error: { code, message: "x" }, status: 400 });
    const onDraft = jest.fn();
    render(<BiographyDraftButton personId="p1" onDraft={onDraft} />);
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(onDraft).not.toHaveBeenCalled();
  });
});
