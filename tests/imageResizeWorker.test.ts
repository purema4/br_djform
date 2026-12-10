import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MAX_DIMENSION } from "@/lib/image/limits"
import type { ResizeResponse } from "@/workers/imageResize.worker"

// Runs the real worker module with browser APIs stubbed, to check its message protocol end to end.
const drawn: { width: number; height: number }[] = []

class FakeOffscreenCanvas {
  constructor(public width: number, public height: number) {
    drawn.push({ width, height })
  }
  getContext() {
    return { fillRect() {}, drawImage() {}, fillStyle: "", imageSmoothingEnabled: false, imageSmoothingQuality: "low" }
  }
  async convertToBlob({ type, quality }: { type: string; quality: number }) {
    return new Blob([new Uint8Array(Math.round(this.width * this.height * quality * 0.1))], { type })
  }
}

let posted: ResizeResponse[]
let onmessage: (e: { data: unknown }) => Promise<void>

beforeEach(async () => {
  drawn.length = 0
  posted = []
  vi.resetModules()
  const self = { postMessage: (m: ResizeResponse) => posted.push(m), onmessage: null as unknown }
  vi.stubGlobal("self", self)
  vi.stubGlobal("OffscreenCanvas", FakeOffscreenCanvas)
  await import("@/workers/imageResize.worker")
  onmessage = self.onmessage as typeof onmessage
})

afterEach(() => vi.unstubAllGlobals())

describe("image resize worker", () => {
  it("returns a JPEG no larger than the max dimension for a huge photo", async () => {
    const close = vi.fn()
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 9000, height: 6000, close })))
    await onmessage({ data: { id: 7, file: new Blob(["raw"]) } })

    expect(posted).toHaveLength(1)
    const res = posted[0]
    expect(res.id).toBe(7)
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.blob.type).toBe("image/jpeg")
    expect(Math.max(...drawn.map((d) => Math.max(d.width, d.height)))).toBeLessThanOrEqual(MAX_DIMENSION)
    expect(close).toHaveBeenCalled()
  })

  it("applies EXIF orientation when decoding", async () => {
    const decode = vi.fn(async () => ({ width: 100, height: 100, close() {} }))
    vi.stubGlobal("createImageBitmap", decode)
    await onmessage({ data: { id: 1, file: new Blob(["raw"]) } })
    expect(decode).toHaveBeenCalledWith(expect.any(Blob), { imageOrientation: "from-image" })
  })

  it("reports undecodable files with a 'decode' code", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("InvalidStateError")))
    await onmessage({ data: { id: 2, file: new Blob(["<html>"]) } })
    expect(posted[0]).toMatchObject({ id: 2, ok: false, code: "decode" })
  })
})
