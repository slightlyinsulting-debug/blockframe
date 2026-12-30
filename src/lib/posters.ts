import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createAdminClient } from "@/lib/supabase/admin";
import { LIMITS } from "@/lib/validation";

const BUCKET = "posters";
const files = (path: string) => [`${path}.webp`, `${path}-sm.webp`];

/** A problem with the image itself, worded for the person uploading it. */
export class PosterError extends Error {}

/**
 * Opens the upload as an image, whatever its name claims, crops it to a 2:3
 * poster and saves it as new WebP files. Anything that isn't a real image fails
 * here, and hidden data such as a photo's location is dropped.
 */
export async function savePoster(file: File, userId: string): Promise<string> {
  if (file.size > LIMITS.posterBytes) throw new PosterError("Choose an image smaller than 4 MB.");
  const input = Buffer.from(await file.arrayBuffer());

  let full: Buffer;
  let small: Buffer;
  try {
    const source = sharp(input, { limitInputPixels: 50_000_000 });
    const meta = await source.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "")) {
      throw new PosterError("Choose a JPG, PNG or WebP image.");
    }
    const { width, height } = meta.autoOrient;
    if (width < LIMITS.posterMinWidth || height < LIMITS.posterMinHeight) {
      throw new PosterError(
        `Choose a larger image, at least ${LIMITS.posterMinWidth} by ${LIMITS.posterMinHeight} pixels.`,
      );
    }
    const posterWidth = Math.floor(Math.min(1000, width, (height * 2) / 3));
    const render = (w: number, quality: number) =>
      source
        .clone()
        .autoOrient()
        .resize(w, Math.round(w * 1.5), { fit: "cover" })
        .flatten({ background: "#1f1929" })
        .webp({ quality })
        .toBuffer();
    [full, small] = await Promise.all([render(posterWidth, 84), render(Math.min(400, posterWidth), 78)]);
  } catch (error) {
    if (error instanceof PosterError) throw error;
    throw new PosterError("That file couldn't be read as an image. Try a different one.");
  }

  const path = `${userId}/${randomUUID()}`;
  const storage = createAdminClient().storage.from(BUCKET);
  const [fullName, smallName] = files(path);
  const options = { contentType: "image/webp", cacheControl: "31536000" };
  const results = await Promise.all([
    storage.upload(fullName, full, options),
    storage.upload(smallName, small, options),
  ]);
  const failed = results.find((result) => result.error);
  if (failed) {
    await deletePosters([path]);
    throw new Error(`Poster upload failed: ${failed.error?.message}`);
  }
  return path;
}

/** Leftover files do no harm, so a failure here is logged and not shown. */
export async function deletePosters(paths: string[]) {
  if (!paths.length) return;
  const { error } = await createAdminClient().storage.from(BUCKET).remove(paths.flatMap(files));
  if (error) console.error("Could not delete posters:", error.message);
}
