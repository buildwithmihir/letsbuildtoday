import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export const BUCKET = "site-media";
const MAX_BYTES = 1_000_000; // the browser compresses to under 700 KB first

type Kind = "jpg" | "png" | "webp";
const MIME: Record<Kind, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

// Look at the first bytes of the file, not at its name or the type the browser claims.
function sniff(b: Uint8Array): Kind | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
    return "png";
  if (
    b.length > 12 &&
    String.fromCharCode(b[0], b[1], b[2], b[3]) === "RIFF" &&
    String.fromCharCode(b[8], b[9], b[10], b[11]) === "WEBP"
  )
    return "webp";
  return null;
}

export type UploadResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

// Checks the file and stores it. Call this only AFTER checking the admin's permission.
export async function uploadImage(file: File, folder: string): Promise<UploadResult> {
  if (!/^[a-z0-9-]+$/.test(folder)) {
    return { ok: false, error: "Invalid upload location." };
  }
  if (file.size === 0) return { ok: false, error: "The photo is empty." };
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "The photo is too large (max 1 MB)." };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) {
    return { ok: false, error: "Only JPG, PNG or WebP photos are allowed." };
  }

  const path = `${folder}/${crypto.randomUUID()}.${kind}`;
  const db = createAdminClient();
  const { error } = await db.storage.from(BUCKET).upload(path, bytes, {
    contentType: MIME[kind],
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    console.error("upload failed:", error.message);
    return { ok: false, error: "Could not upload the photo. Please try again." };
  }

  const { data } = db.storage.from(BUCKET).getPublicUrl(path);
  return { ok: true, url: data.publicUrl };
}

// Removes a file we uploaded earlier (ignores any other address).
export async function deleteImageByUrl(url: string | null | undefined) {
  if (!url) return;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i === -1) return;

  const path = decodeURIComponent(url.slice(i + marker.length).split("?")[0]);
  if (!/^[a-z0-9-]+\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path)) return;

  try {
    await createAdminClient().storage.from(BUCKET).remove([path]);
  } catch (e) {
    console.error("delete image failed:", e);
  }
}