import { describe, expect, it, vi } from "vitest"
import { S3Client } from "@aws-sdk/client-s3"
import { S3FileUploadStrategy } from "@/services/S3FileUploadStrategy"
import { imageFile } from "./helpers"

describe("S3FileUploadStrategy", () => {
  it("does not use the client-supplied filename in the object key", async () => {
    const send = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({} as never)
    const res = await new S3FileUploadStrategy("bucket", "us-east-1").upload(imageFile("image/png", 10, "../../evil name<script>.PNG"))

    const input = (send.mock.calls[0][0] as { input: { Key: string; ContentType: string } }).input
    expect(input.Key).toMatch(/^djregistration_uploads\/[0-9a-f-]{36}\.png$/)
    expect(input.ContentType).toBe("image/png")
    expect(res).toEqual({ success: true, data: `https://bucket.s3.amazonaws.com/${input.Key}` })
    send.mockRestore()
  })

  it("returns a failure when S3 errors", async () => {
    const send = vi.spyOn(S3Client.prototype, "send").mockRejectedValue(new Error("boom"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await new S3FileUploadStrategy("bucket", "us-east-1").upload(imageFile())
    expect(res.success).toBe(false)
    send.mockRestore()
  })
})
