jest.mock("tesseract.js", () => ({ createWorker: jest.fn() }));

import { createWorker } from "tesseract.js";
import { TesseractOcrProvider } from "@/lib/ocr/providers/tesseract";

const createWorkerMock = createWorker as jest.MockedFunction<typeof createWorker>;

describe("TesseractOcrProvider", () => {
  beforeEach(() => {
    process.env.TESSERACT_CORE_PATH = "/opt/tesseract/core";
    process.env.TESSERACT_LANG_PATH = "/opt/tesseract/lang";
    process.env.TESSERACT_WORKER_PATH = "/opt/tesseract/worker.min.js";
  });

  afterEach(() => {
    delete process.env.TESSERACT_CORE_PATH;
    delete process.env.TESSERACT_LANG_PATH;
    delete process.env.TESSERACT_WORKER_PATH;
    jest.clearAllMocks();
  });

  it("creates a Vietnamese worker, recognizes the image, and terminates it", async () => {
    const recognize = jest.fn().mockResolvedValue({
      data: { text: "Nguyễn Văn An", confidence: 84 },
    });
    const terminate = jest.fn().mockResolvedValue(undefined);
    createWorkerMock.mockResolvedValue({ recognize, terminate } as never);
    const provider = new TesseractOcrProvider();
    const input = { buffer: Buffer.from("image"), mimeType: "image/jpeg" };

    await expect(provider.recognize(input)).resolves.toEqual({
      rawText: "Nguyễn Văn An",
      confidence: 0.84,
    });

    expect(createWorkerMock).toHaveBeenCalledWith("vie", 1, {
      corePath: "/opt/tesseract/core",
      langPath: "/opt/tesseract/lang",
      workerPath: "/opt/tesseract/worker.min.js",
    });
    expect(recognize).toHaveBeenCalledWith(input.buffer);
    expect(terminate).toHaveBeenCalledTimes(1);
  });

  it("terminates the worker when recognition rejects", async () => {
    const recognize = jest.fn().mockRejectedValue(new Error("recognition failed"));
    const terminate = jest.fn().mockResolvedValue(undefined);
    createWorkerMock.mockResolvedValue({ recognize, terminate } as never);
    const provider = new TesseractOcrProvider();

    await expect(
      provider.recognize({ buffer: Buffer.from("image"), mimeType: "image/jpeg" }),
    ).rejects.toThrow("recognition failed");

    expect(terminate).toHaveBeenCalledTimes(1);
  });
});
