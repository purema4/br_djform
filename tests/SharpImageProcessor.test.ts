import { beforeEach, describe, expect, it, vi } from "vitest"
import sharp from "sharp"
import zlib from "node:zlib"
import { SharpImageProcessor } from "@/services/SharpImageProcessor"
import { MAX_DIMENSION } from "@/lib/image/limits"

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {})
})

const solid = (width: number, height: number, channels: 3 | 4 = 3) =>
  sharp({ create: { width, height, channels, background: channels === 4 ? { r: 255, g: 0, b: 0, alpha: 0.3 } : "#336699" } })

async function toFile(buf: Buffer, name: string, type: string) {
  return new File([new Uint8Array(buf)], name, { type })
}

async function processed(file: File) {
  const res = await new SharpImageProcessor().process(file)
  if (!res.success) throw new Error(res.error)
  const buf = Buffer.from(await res.data.arrayBuffer())
  return { file: res.data, buf, meta: await sharp(buf).metadata() }
}

// PNG whose header claims a huge canvas but whose file is tiny: a classic decompression bomb.
function pngBomb(width: number, height: number) {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type, "ascii"), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(zlib.crc32(td))
    return Buffer.concat([len, td, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.set([8, 2, 0, 0, 0], 8) // 8-bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(Buffer.alloc(1024))),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

describe("SharpImageProcessor", () => {
  it("shrinks a large photo to the max dimension and outputs JPEG", async () => {
    const input = await solid(5000, 3000).png().toBuffer()
    const { file, meta } = await processed(await toFile(input, "big.png", "image/png"))
    expect(meta.format).toBe("jpeg")
    expect(meta.width).toBe(MAX_DIMENSION)
    expect(meta.height).toBe(1536)
    expect(file.type).toBe("image/jpeg")
    expect(file.name).toBe("big.jpg")
  })

  it("does not enlarge small images", async () => {
    const input = await solid(400, 300).jpeg().toBuffer()
    const { meta } = await processed(await toFile(input, "small.jpg", "image/jpeg"))
    expect([meta.width, meta.height]).toEqual([400, 300])
  })

  it("strips EXIF metadata, including GPS location", async () => {
    const input = await solid(300, 200)
      .jpeg()
      .withExif({ IFD0: { Make: "PhoneCo", Model: "Serial-123" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "45/1 30/1 0/1" } })
      .toBuffer()
    expect((await sharp(input).metadata()).exif).toBeDefined()

    const { buf, meta } = await processed(await toFile(input, "gps.jpg", "image/jpeg"))
    expect(meta.exif).toBeUndefined()
    expect(meta.icc).toBeUndefined()
    expect(buf.includes(Buffer.from("Serial-123"))).toBe(false)
  })

  it("applies EXIF orientation before dropping it", async () => {
    const input = await solid(200, 100).jpeg().withMetadata({ orientation: 6 }).toBuffer()
    const { meta } = await processed(await toFile(input, "rotated.jpg", "image/jpeg"))
    expect([meta.width, meta.height]).toEqual([100, 200])
    expect(meta.orientation).toBeUndefined()
  })

  it("flattens transparency onto white", async () => {
    const input = await solid(50, 50, 4).png().toBuffer()
    const { meta } = await processed(await toFile(input, "alpha.png", "image/png"))
    expect(meta.hasAlpha).toBe(false)
    expect(meta.channels).toBe(3)
  })

  it("rejects HTML disguised as an image", async () => {
    const res = await new SharpImageProcessor().process(await toFile(Buffer.from("<html><script>alert(1)</script></html>"), "x.png", "image/png"))
    expect(res.success).toBe(false)
  })

  it("rejects SVG even with an image MIME type (can carry scripts)", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script><rect width="10" height="10"/></svg>')
    const res = await new SharpImageProcessor().process(await toFile(svg, "x.png", "image/png"))
    expect(res).toEqual({ success: false, error: "Unsupported image format" })
  })

  it("rejects decompression bombs without decoding them", async () => {
    const bomb = pngBomb(30000, 30000) // 900 megapixels claimed, ~1 KB on disk
    expect(bomb.length).toBeLessThan(2048)
    const res = await new SharpImageProcessor().process(await toFile(bomb, "bomb.png", "image/png"))
    expect(res.success).toBe(false)
  })

  it("rejects truncated / corrupt images", async () => {
    const good = await solid(500, 500).jpeg().toBuffer()
    const res = await new SharpImageProcessor().process(await toFile(good.subarray(0, 200), "broken.jpg", "image/jpeg"))
    expect(res.success).toBe(false)
  })

  it("sanitises the output file name", async () => {
    const input = await solid(10, 10).png().toBuffer()
    const { file } = await processed(await toFile(input, "../../etc/pa ss<wd>.png", "image/png"))
    expect(file.name).toMatch(/^[\w-]+\.jpg$/)
  })
})
