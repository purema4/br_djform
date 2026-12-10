import { browserDeps, compressImage, ImageDecodeError, ImageTooLargeError } from "./compressImage"
import type { ResizeRequest, ResizeResponse } from "@/workers/imageResize.worker"

const WORKER_TIMEOUT_MS = 60_000

let worker: Worker | null = null
let nextId = 0

function getWorker(): Worker {
  worker ??= new Worker(new URL("../../workers/imageResize.worker.ts", import.meta.url), { type: "module" })
  return worker
}

function resizeInWorker(file: Blob): Promise<Blob> {
  const w = getWorker()
  const id = ++nextId
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer)
      w.removeEventListener("message", onMessage)
      w.removeEventListener("error", onError)
    }
    const onMessage = (e: MessageEvent<ResizeResponse>) => {
      if (e.data.id !== id) return
      cleanup()
      if (e.data.ok) return resolve(e.data.blob)
      if (e.data.code === "decode") return reject(new ImageDecodeError())
      if (e.data.code === "too-large") return reject(new ImageTooLargeError())
      reject(new Error(e.data.message))
    }
    const onError = () => {
      cleanup()
      worker?.terminate()
      worker = null
      reject(new Error("Image worker crashed"))
    }
    const timer = setTimeout(() => {
      onError()
    }, WORKER_TIMEOUT_MS)
    w.addEventListener("message", onMessage)
    w.addEventListener("error", onError)
    w.postMessage({ id, file } satisfies ResizeRequest)
  })
}

/**
 * Shrink any user-picked image to a JPEG that fits the upload limits.
 * Runs in a Web Worker when the browser supports OffscreenCanvas, otherwise on the main thread.
 * Throws ImageDecodeError / ImageTooLargeError with a user-facing message.
 */
export async function resizeImage(file: File): Promise<File> {
  let blob: Blob | null = null

  if (typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined") {
    try {
      blob = await resizeInWorker(file)
    } catch (e) {
      if (e instanceof ImageDecodeError || e instanceof ImageTooLargeError) throw e
      // Worker unavailable or crashed: fall back to the main thread below.
    }
  }

  blob ??= await compressImage(file, browserDeps())

  const base = file.name.replace(/\.[^.]*$/, "") || "picture"
  return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: Date.now() })
}
