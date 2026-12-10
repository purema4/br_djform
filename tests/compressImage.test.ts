import { describe, expect, it, vi } from "vitest"
import { compressImage, fitWithin, ImageDecodeError, ImageTooLargeError, type CompressDeps } from "@/lib/image/compressImage"
import { MAX_DIMENSION } from "@/lib/image/limits"

// Fake encoder: output size is proportional to pixels x quality, so we can steer the algorithm.
function fakeDeps(width: number, height: number, bytesPerPixelAtQ1 = 1) {
  const close = vi.fn()
  // Only the size matters to the algorithm, so don't allocate real bytes.
  const encode = vi.fn(async (_img, w: number, h: number, q: number) => ({ size: Math.round(w * h * q * bytesPerPixelAtQ1), type: "image/jpeg" }) as Blob)
  const deps: CompressDeps = {
    decode: vi.fn(async () => ({ width, height, source: {} as CanvasImageSource, close })),
    encode,
  }
  return { deps, encode, close }
}

describe("fitWithin", () => {
  it("scales the longest edge down to the max, keeping aspect ratio", () => {
    expect(fitWithin(6000, 4000, 2560)).toEqual({ width: 2560, height: 1707 })
    expect(fitWithin(3000, 9000, 2560)).toEqual({ width: 853, height: 2560 })
  })

  it("never enlarges small images", () => {
    expect(fitWithin(800, 600, 2560)).toEqual({ width: 800, height: 600 })
  })

  it("rejects zero or invalid dimensions", () => {
    expect(() => fitWithin(0, 100, 2560)).toThrow(ImageDecodeError)
    expect(() => fitWithin(NaN, 100, 2560)).toThrow(ImageDecodeError)
  })
})

describe("compressImage", () => {
  it("caps dimensions and returns the first encoding under the target size", async () => {
    const { deps, encode, close } = fakeDeps(8000, 6000, 0.1)
    const out = await compressImage(new Blob(["x"]), deps, { targetBytes: 1_000_000 })
    expect(encode).toHaveBeenCalledOnce()
    expect(encode.mock.calls[0].slice(1)).toEqual([MAX_DIMENSION, 1920, 0.85])
    expect(out.size).toBeLessThanOrEqual(1_000_000)
    expect(close).toHaveBeenCalledOnce()
  })

  it("lowers quality before shrinking dimensions", async () => {
    const { deps, encode } = fakeDeps(1000, 1000)
    await compressImage(new Blob(["x"]), deps, { targetBytes: 700_000 })
    expect(encode.mock.calls.map((c) => c[3])).toEqual([0.85, 0.75, 0.65])
    expect(encode.mock.calls.every((c) => c[1] === 1000)).toBe(true)
  })

  it("shrinks dimensions when quality alone is not enough (very large photo)", async () => {
    const { deps, encode } = fakeDeps(12000, 9000, 1)
    const out = await compressImage(new Blob(["x"]), deps, { targetBytes: 2_000_000, maxBytes: 4_000_000 })
    const lastWidth = encode.mock.calls.at(-1)![1]
    expect(lastWidth).toBeLessThan(MAX_DIMENSION)
    expect(out.size).toBeLessThanOrEqual(2_000_000)
  })

  it("throws ImageTooLargeError when nothing gets under the hard cap", async () => {
    const { deps, close } = fakeDeps(4000, 4000, 1000)
    await expect(compressImage(new Blob(["x"]), deps, { targetBytes: 10, maxBytes: 10 })).rejects.toBeInstanceOf(ImageTooLargeError)
    expect(close).toHaveBeenCalledOnce()
  })

  it("throws ImageDecodeError when the browser cannot read the file", async () => {
    const deps: CompressDeps = { decode: vi.fn().mockRejectedValue(new DOMException("bad")), encode: vi.fn() }
    await expect(compressImage(new Blob(["not an image"]), deps)).rejects.toBeInstanceOf(ImageDecodeError)
    expect(deps.encode).not.toHaveBeenCalled()
  })
})
