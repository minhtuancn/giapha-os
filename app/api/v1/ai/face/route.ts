import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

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

    // TODO: Tích hợp @vladmandic/face-api để trích xuất đặc trưng
    // Giả lập (Mock) sinh ra mảng Float32 ngẫu nhiên (128 chiều)
    const mockDescriptor = Array.from({ length: 128 }, () => Math.random());

    return NextResponse.json({
      success: true,
      message: "Trích xuất khuôn mặt thành công",
      data: {
        faceDescriptors: mockDescriptor,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
