/// <reference lib="webworker" />
// Shrinks the artist picture off the main thread so the page stays responsive with large photos.
import { browserDeps, compressImage, ImageDecodeError, ImageTooLargeError } from "@/lib/image/compressImage"

export type ResizeRequest = { id: number; file: Blob }
export type ResizeResponse =
  | { id: number; ok: true; blob: Blob }
  | { id: number; ok: false; code: "decode" | "too-large" | "internal"; message: string }

const ctx = self as unknown as DedicatedWorkerGlobalScope

ctx.onmessage = async (event: MessageEvent<ResizeRequest>) => {
  const { id, file } = event.data
  try {
    const blob = await compressImage(file, browserDeps())
    ctx.postMessage({ id, ok: true, blob } satisfies ResizeResponse)
  } catch (e) {
    const code = e instanceof ImageDecodeError ? "decode" : e instanceof ImageTooLargeError ? "too-large" : "internal"
    ctx.postMessage({ id, ok: false, code, message: e instanceof Error ? e.message : String(e) } satisfies ResizeResponse)
  }
}
