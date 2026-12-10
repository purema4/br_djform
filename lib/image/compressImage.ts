import { MAX_DIMENSION, TARGET_BYTES, UPLOAD_MAX_BYTES } from "./limits"

/** The browser couldn't read the file as an image (corrupt, or a format it can't decode such as HEIC on Chrome). */
export class ImageDecodeError extends Error {
  constructor(message = "This image could not be read. Please use a JPG, PNG or WebP file.") {
    super(message)
    this.name = "ImageDecodeError"
  }
}

/** Even at the smallest size/quality we try, the image stays over the upload limit. */
export class ImageTooLargeError extends Error {
  constructor(message = "This image could not be made small enough. Please try another picture.") {
    super(message)
    this.name = "ImageTooLargeError"
  }
}

export type DecodedImage = { width: number; height: number; source: CanvasImageSource; close?: () => void }

/** Platform hooks, so the algorithm can run in a Web Worker, on the main thread, or in tests. */
export type CompressDeps = {
  decode(blob: Blob): Promise<DecodedImage>
  encode(image: DecodedImage, width: number, height: number, quality: number): Promise<Blob>
}

export type CompressOptions = { maxDimension?: number; targetBytes?: number; maxBytes?: number }

const QUALITIES = [0.85, 0.75, 0.65, 0.55]
const MAX_DOWNSCALES = 4

/** Scale (width, height) to fit inside a max x max box, keeping aspect ratio and never enlarging. */
export function fitWithin(width: number, height: number, max: number) {
  if (!(width > 0 && height > 0)) throw new ImageDecodeError()
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/**
 * Re-encode an image as JPEG that fits MAX_DIMENSION and, ideally, TARGET_BYTES.
 * Lowers quality first, then dimensions. Throws if it can't get under maxBytes.
 */
export async function compressImage(blob: Blob, deps: CompressDeps, opts: CompressOptions = {}): Promise<Blob> {
  const maxDimension = opts.maxDimension ?? MAX_DIMENSION
  const targetBytes = opts.targetBytes ?? TARGET_BYTES
  const maxBytes = opts.maxBytes ?? UPLOAD_MAX_BYTES

  let image: DecodedImage
  try {
    image = await deps.decode(blob)
  } catch {
    throw new ImageDecodeError()
  }

  try {
    let { width, height } = fitWithin(image.width, image.height, maxDimension)
    let smallest: Blob | null = null

    for (let round = 0; round <= MAX_DOWNSCALES; round++) {
      for (const quality of QUALITIES) {
        const out = await deps.encode(image, width, height, quality)
        if (!smallest || out.size < smallest.size) smallest = out
        if (out.size <= targetBytes) return out
      }
      ;({ width, height } = fitWithin(width, height, Math.round(Math.max(width, height) * 0.75)))
    }

    if (smallest && smallest.size <= maxBytes) return smallest
    throw new ImageTooLargeError()
  } finally {
    image.close?.()
  }
}

/** Browser implementation: createImageBitmap + OffscreenCanvas (worker) or <canvas> (main thread fallback). */
export function browserDeps(): CompressDeps {
  return {
    async decode(blob) {
      const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" })
      return { width: bitmap.width, height: bitmap.height, source: bitmap, close: () => bitmap.close() }
    },
    async encode(image, width, height, quality) {
      if (typeof OffscreenCanvas !== "undefined") {
        const canvas = new OffscreenCanvas(width, height)
        draw(canvas.getContext("2d"), image, width, height)
        return canvas.convertToBlob({ type: "image/jpeg", quality })
      }
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      draw(canvas.getContext("2d"), image, width, height)
      return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas encoding failed"))), "image/jpeg", quality),
      )
    },
  }
}

function draw(
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null,
  image: DecodedImage,
  width: number,
  height: number,
) {
  if (!ctx) throw new Error("Canvas 2D context unavailable")
  ctx.fillStyle = "#fff" // JPEG has no alpha: flatten transparent PNG/WebP onto white, not black
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(image.source, 0, 0, width, height)
}
