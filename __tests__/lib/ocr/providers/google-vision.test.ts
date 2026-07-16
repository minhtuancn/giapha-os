import { GoogleVisionOcrProvider } from "@/lib/ocr/providers/google-vision";

describe("GoogleVisionOcrProvider", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("sends image content for text detection and maps text with mean confidence", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          responses: [
            {
              fullTextAnnotation: { text: "Nguyễn Văn An" },
              textAnnotations: [
                { confidence: 0.8 },
                { confidence: 0.6 },
                { description: "Nguyễn Văn An" },
              ],
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const provider = new GoogleVisionOcrProvider("test-key");

    await expect(
      provider.recognize({
        buffer: Buffer.from("image"),
        mimeType: "image/jpeg",
      }),
    ).resolves.toEqual({ rawText: "Nguyễn Văn An", confidence: 0.7 });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://vision.googleapis.com/v1/images:annotate?key=test-key",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: [
            {
              image: { content: Buffer.from("image").toString("base64") },
              features: [{ type: "TEXT_DETECTION" }],
            },
          ],
        }),
      }),
    );
  });

  it("rejects failed requests without exposing the API key", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(new Response(null, { status: 401 }));
    const provider = new GoogleVisionOcrProvider("sensitive-key");

    await expect(
      provider.recognize({ buffer: Buffer.from("image"), mimeType: "image/jpeg" }),
    ).rejects.toThrow("Google Vision OCR request failed");
    await expect(
      provider.recognize({ buffer: Buffer.from("image"), mimeType: "image/jpeg" }),
    ).rejects.not.toThrow("sensitive-key");
  });

  it("rejects Google response errors without exposing provider details or the API key", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          responses: [{ error: { message: "Invalid key sensitive-key", code: 403 } }],
        }),
        { status: 200 },
      ),
    );
    const provider = new GoogleVisionOcrProvider("sensitive-key");

    await expect(
      provider.recognize({ buffer: Buffer.from("image"), mimeType: "image/jpeg" }),
    ).rejects.toThrow("Google Vision OCR request failed");
    await expect(
      provider.recognize({ buffer: Buffer.from("image"), mimeType: "image/jpeg" }),
    ).rejects.not.toThrow("Invalid key sensitive-key");
  });

  it.each([
    ["network failures", new TypeError("getaddrinfo ENOTFOUND vision.googleapis.com?key=sensitive-key")],
    ["invalid JSON", new SyntaxError("Unexpected token s in JSON at position 0")],
  ])("normalizes %s without exposing internal details", async (_scenario, failure) => {
    const response = new Response(null, { status: 200 });
    jest.spyOn(global, "fetch").mockImplementation(async () => {
      if (failure instanceof SyntaxError) {
        jest.spyOn(response, "json").mockRejectedValueOnce(failure);
        return response;
      }

      throw failure;
    });
    const provider = new GoogleVisionOcrProvider("sensitive-key");

    await expect(
      provider.recognize({ buffer: Buffer.from("image"), mimeType: "image/jpeg" }),
    ).rejects.toThrow("Google Vision OCR request failed");
    await expect(
      provider.recognize({ buffer: Buffer.from("image"), mimeType: "image/jpeg" }),
    ).rejects.not.toThrow(String(failure));
  });
});
