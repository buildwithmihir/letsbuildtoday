import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin";
import { uploadImage } from "@/lib/storage";

export const runtime = "nodejs";

// One photo per request. uploadImage() checks the real file type and the size.
export async function POST(request: Request) {
  // 1) must be a logged-in, active admin
  const admin = await getAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Please sign in again." }, { status: 401 });
  }

  // 2) must come from our own site
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ ok: false, error: "Not allowed." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ ok: false, error: "Not allowed." }, { status: 403 });
    }
  }

  // 3) read the photo
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > 1_400_000) {
    return NextResponse.json({ ok: false, error: "The photo is too large." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "No photo was sent." }, { status: 400 });
  }

  const res = await uploadImage(file, "gallery");
  if (!res.ok) {
    return NextResponse.json({ ok: false, error: res.error }, { status: 422 });
  }
  return NextResponse.json({ ok: true, url: res.url });
}