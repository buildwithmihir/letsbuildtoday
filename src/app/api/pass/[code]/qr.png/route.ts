import { NextResponse } from "next/server";
import QRCode from "qrcode";

export const runtime = "nodejs";

// REG- plus 8 letters or numbers. Only a code in this shape is ever drawn.
const CODE = /^REG-[A-Z0-9]{8}$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: raw } = await params;
  const code = raw.toUpperCase();
  if (!CODE.test(code)) return new NextResponse("Not found", { status: 404 });

  const png = await QRCode.toBuffer(code, {
    type: "png",
    width: 360,
    margin: 1,
    errorCorrectionLevel: "M",
  });

  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      // the picture of a code never changes
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
