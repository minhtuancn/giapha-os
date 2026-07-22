import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { imageBase64 } = body;

    if (!imageBase64) {
      return NextResponse.json(
        { error: "Vui lòng cung cấp hình ảnh (imageBase64)" },
        { status: 400 }
      );
    }

    // TODO: Gửi ảnh lên OpenAI Vision API hoặc Google Cloud Vision
    // Prompt: "Trích xuất thông tin Tên, Năm Sinh, Năm Mất từ bia mộ/văn bản này. Trả về JSON."
    
    // Giả lập kết quả trả về từ AI
    const mockOCRResult = {
      fullName: "Nguyễn Văn Chữ Cổ",
      birthYear: 1910,
      deathYear: 1980,
      rawText: "Đây là văn bản giả lập được dịch từ chữ Hán Nôm...",
    };

    return NextResponse.json({
      success: true,
      message: "Nhận diện văn tự thành công",
      data: mockOCRResult,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
