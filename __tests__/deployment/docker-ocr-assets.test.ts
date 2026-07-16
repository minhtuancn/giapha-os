import { readFile } from "node:fs/promises";
import path from "node:path";

describe("Docker OCR assets", () => {
  it("bakes the local Tesseract worker, core, and Vietnamese language data at provider paths", async () => {
    const dockerfile = await readFile(path.join(process.cwd(), "Dockerfile"), "utf8");

    expect(dockerfile).toContain("tesseract.js/dist/worker.min.js");
    expect(dockerfile).toContain("tesseract.js-core/tesseract-core.wasm.js");
    expect(dockerfile).toContain("COPY --from=builder /app/node_modules/.pnpm/tesseract.js-core@7.0.0/node_modules/tesseract.js-core/tesseract-core.wasm /opt/tesseract/core/tesseract-core.wasm");
    expect(dockerfile).toContain("vie.traineddata");
    expect(dockerfile).toContain("ENV TESSERACT_WORKER_PATH=/opt/tesseract/worker.min.js");
    expect(dockerfile).toContain("ENV TESSERACT_CORE_PATH=/opt/tesseract/core/tesseract-core.wasm.js");
    expect(dockerfile).toContain("ENV TESSERACT_LANG_PATH=/opt/tesseract/lang");
  });
});
