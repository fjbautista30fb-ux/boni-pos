import { createClient } from "@/utils/supabase/client";

export const PRODUCT_IMAGES_BUCKET = "product-images";
export const PRODUCT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PRODUCT_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

type UploadProductImageResult =
  | { success: true; publicUrl: string; path: string }
  | { success: false; error: string };

function extensionForMime(mime: string): string | null {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return null;
  }
}

function resolveImageMime(file: File): string | null {
  if (
    PRODUCT_IMAGE_MIME_TYPES.includes(
      file.type as (typeof PRODUCT_IMAGE_MIME_TYPES)[number],
    )
  ) {
    return file.type;
  }

  // Some camera/file pickers omit type or use aliases.
  if (file.type === "image/jpg") return "image/jpeg";

  const name = file.name.toLowerCase();
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";

  return null;
}

export function productImagePathFromPublicUrl(
  publicUrl: string,
): string | null {
  const marker = `/object/public/${PRODUCT_IMAGES_BUCKET}/`;
  const index = publicUrl.indexOf(marker);
  if (index === -1) return null;
  const path = publicUrl.slice(index + marker.length);
  return path.length > 0 ? decodeURIComponent(path) : null;
}

export async function uploadProductImage(input: {
  file: File;
  storeId: string | number;
}): Promise<UploadProductImageResult> {
  const mime = resolveImageMime(input.file);
  if (!mime) {
    return {
      success: false,
      error: "Use a JPEG, PNG, or WebP image",
    };
  }

  if (input.file.size > PRODUCT_IMAGE_MAX_BYTES) {
    return {
      success: false,
      error: "Image must be 5MB or smaller",
    };
  }

  const ext = extensionForMime(mime);
  if (!ext) {
    return { success: false, error: "Unsupported image type" };
  }

  const path = `${input.storeId}/${crypto.randomUUID()}.${ext}`;
  const supabase = createClient();

  const { error } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(path, input.file, {
      cacheControl: "3600",
      upsert: false,
      contentType: mime,
    });

  if (error) {
    return { success: false, error: error.message };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path);

  return { success: true, publicUrl, path };
}

export async function removeProductImage(
  publicUrlOrPath: string,
): Promise<{ success: true } | { success: false; error: string }> {
  const path =
    productImagePathFromPublicUrl(publicUrlOrPath) ?? publicUrlOrPath;

  if (!path) {
    return { success: false, error: "Invalid image path" };
  }

  const supabase = createClient();
  const { error } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .remove([path]);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}
