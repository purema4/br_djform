import { describe, expect, it, vi } from "vitest"
import { SubmitFormUseCase, type IFileUploadStrategy, type IFormRepository, type IHCaptchaService, type IImageProcessor } from "@/lib/DJFormUseCase"
import { imageFile, validInput } from "./helpers"

const processedFile = imageFile("image/jpeg", 10, "processed.jpg")

function setup({ captchaOk = true, processOk = true, uploadOk = true, saveOk = true } = {}) {
  const processor: IImageProcessor = {
    process: vi.fn(async () => (processOk ? { success: true as const, data: processedFile } : { success: false as const, error: "bad image" })),
  }
  const captcha: IHCaptchaService = {
    verify: vi.fn(async () => (captchaOk ? { success: true as const, data: true } : { success: false as const, error: "bad captcha" })),
  }
  const uploader: IFileUploadStrategy = {
    upload: vi.fn(async () => (uploadOk ? { success: true as const, data: "https://bucket/img.png" } : { success: false as const, error: "s3 down" })),
  }
  const repo: IFormRepository = {
    save: vi.fn(async (p) => (saveOk ? { success: true as const, data: p } : { success: false as const, error: "sp down" })),
  }
  return { captcha, processor, uploader, repo, useCase: new SubmitFormUseCase(captcha, processor, uploader, repo) }
}

describe("SubmitFormUseCase", () => {
  it("stops before uploading or saving when the captcha fails", async () => {
    const { useCase, uploader, repo } = setup({ captchaOk: false })
    const res = await useCase.execute(validInput({ fileImage: imageFile() }))
    expect(res.success).toBe(false)
    expect(uploader.upload).not.toHaveBeenCalled()
    expect(repo.save).not.toHaveBeenCalled()
  })

  it("saves without uploading when there is no image", async () => {
    const { useCase, uploader, repo } = setup()
    const res = await useCase.execute(validInput())
    expect(res.success).toBe(true)
    expect(uploader.upload).not.toHaveBeenCalled()
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it("uploads the image and saves its URL", async () => {
    const { useCase, repo } = setup()
    await useCase.execute(validInput({ fileImage: imageFile() }))
    expect(vi.mocked(repo.save).mock.calls[0][0].fileImage).toBe("https://bucket/img.png")
  })

  it("never passes the captcha token to the repository", async () => {
    const { useCase, repo } = setup()
    await useCase.execute(validInput())
    expect(vi.mocked(repo.save).mock.calls[0][0]).not.toHaveProperty("captchaToken")
  })

  it("uploads the processed image, never the raw upload", async () => {
    const { useCase, processor, uploader } = setup()
    const raw = imageFile("image/png", 5000, "raw.png")
    await useCase.execute(validInput({ fileImage: raw }))
    expect(processor.process).toHaveBeenCalledWith(raw)
    expect(uploader.upload).toHaveBeenCalledWith(processedFile)
  })

  it("does not upload or save when image processing fails", async () => {
    const { useCase, uploader, repo } = setup({ processOk: false })
    const res = await useCase.execute(validInput({ fileImage: imageFile() }))
    expect(res).toEqual({ success: false, error: "bad image" })
    expect(uploader.upload).not.toHaveBeenCalled()
    expect(repo.save).not.toHaveBeenCalled()
  })

  it("does not process images before the captcha passes", async () => {
    const { useCase, processor } = setup({ captchaOk: false })
    await useCase.execute(validInput({ fileImage: imageFile() }))
    expect(processor.process).not.toHaveBeenCalled()
  })

  it("does not save when the upload fails", async () => {
    const { useCase, repo } = setup({ uploadOk: false })
    const res = await useCase.execute(validInput({ fileImage: imageFile() }))
    expect(res).toEqual({ success: false, error: "s3 down" })
    expect(repo.save).not.toHaveBeenCalled()
  })

  it("reports a repository failure", async () => {
    const { useCase } = setup({ saveOk: false })
    expect(await useCase.execute(validInput())).toEqual({ success: false, error: "sp down" })
  })
})
