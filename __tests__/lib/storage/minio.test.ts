import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { MinioStorageProvider } from "@/lib/storage/minio";
import { StorageObjectTooLargeError } from "@/lib/storage/types";

jest.mock("@aws-sdk/client-s3", () => ({
  S3Client: jest.fn(),
  GetObjectCommand: jest.fn(),
  PutObjectCommand: jest.fn(),
  DeleteObjectsCommand: jest.fn(),
}));

const mockS3Client = S3Client as jest.MockedClass<typeof S3Client>;
const mockGetObjectCommand = GetObjectCommand as jest.MockedClass<typeof GetObjectCommand>;
const MAX_BYTES = 10 * 1024 * 1024;

function streamFromChunks(chunks: Uint8Array[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

describe("MinioStorageProvider.download", () => {
  const send = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockS3Client.mockImplementation(() => ({ send }) as unknown as S3Client);
  });

  it("rejects a declared object larger than maxBytes before materializing its stream", async () => {
    const transformToWebStream = jest.fn();
    send.mockResolvedValue({ ContentLength: MAX_BYTES + 1, Body: { transformToWebStream } });
    const storage = new MinioStorageProvider();

    await expect(storage.download("grave-photos", "marker.jpg", { maxBytes: MAX_BYTES })).rejects.toBeInstanceOf(StorageObjectTooLargeError);

    expect(mockGetObjectCommand).toHaveBeenCalledWith({ Bucket: "grave-photos", Key: "marker.jpg" });
    expect(transformToWebStream).not.toHaveBeenCalled();
  });

  it.each([undefined, MAX_BYTES])("rejects a stream exceeding maxBytes when ContentLength is %p", async (contentLength) => {
    const transformToWebStream = jest.fn(() => streamFromChunks([new Uint8Array(MAX_BYTES), new Uint8Array(1)]));
    send.mockResolvedValue({ ContentLength: contentLength, Body: { transformToWebStream } });
    const storage = new MinioStorageProvider();

    const download = await storage.download("grave-photos", "marker.jpg", { maxBytes: MAX_BYTES });

    await expect(new Response(download.body).arrayBuffer()).rejects.toBeInstanceOf(StorageObjectTooLargeError);
  });
});
