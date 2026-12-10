import sharp from "sharp"
import { IImageProcessor } from "@/lib/DJFormUseCase"
import { Result } from "@/types/generics"
import { MAX_DIMENSION, MAX_INPUT_PIXELS } from "@/lib/image/limits"

// Formats sharp detects from the actual bytes (the browser-supplied MIME type is not trusted).
const DECODABLE_FORMATS = new Set(["jpeg", "png", "webp", "gif", "heif"]) // heif covers AVIF in sharp's prebuilt binaries

sharp.cache(false) // no cross-request pixel cache in a long-running server
sharp.concurrency(1) // bound CPU per image; requests still run in parallel

/**
 * Re-encodes every upload server-side, even though the browser already shrank it:
 * - proves the bytes really are an image (rejects HTML/SVG/polyglots disguised as image/*),
 * - refuses decompression bombs (huge pixel counts in a small file),
 * - drops all metadata, including EXIF GPS location and camera serials,
 * - caps dimensions and normalises to JPEG.
 */
export class SharpImageProcessor implements IImageProcessor {
  constructor(
    private readonly maxDimension = MAX_DIMENSION,
    private readonly maxInputPixels = MAX_INPUT_PIXELS,
  ) {}

  async process(file: File): Promise<Result<File>> {
    try {
      const input = Buffer.from(await file.arrayBuffer())
      const options = { limitInputPixels: this.maxInputPixels, failOn: "error" as const, animated: false }

      const meta = await sharp(input, options).metadata()
      if (!meta.format || !DECODABLE_FORMATS.has(meta.format)) {
        return { success: false, error: "Unsupported image format" }
      }
      if (!meta.width || !meta.height || meta.width * meta.height > this.maxInputPixels) {
        return { success: false, error: "Image dimensions are too large" }
      }

      const output = await sharp(input, options)
        .rotate() // apply EXIF orientation before metadata is dropped
        .resize({ width: this.maxDimension, height: this.maxDimension, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .toColourspace("srgb")
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer() // metadata is not copied unless .withMetadata()/.keepMetadata() is called

      const base = file.name.replace(/\.[^.]*$/, "").replace(/[^\w-]/g, "").slice(0, 50) || "picture"
      return { success: true, data: new File([new Uint8Array(output)], `${base}.jpg`, { type: "image/jpeg" }) }
    } catch (e) {
      console.error("Image processing failed:", e)
      return { success: false, error: "Invalid or unreadable image" }
    }
  }
}
