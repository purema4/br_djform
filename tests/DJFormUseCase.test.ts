import { describe, expect, it, vi } from "vitest"
import { SubmitFormUseCase, type IFileUploadStrategy, type IFormRepository, type IHCaptchaService } from "@/lib/DJFormUseCase"
import { imageFile, validInput } from "./helpers"

function setup({ captchaOk = true, uploadOk = true, saveOk = true } = {}) {
  const captcha: IHCaptchaService = {
    verify: vi.fn(async () => (captchaOk ? { success: true as const, data: true } : { success: false as const, error: "bad captcha" })),
  }
  const uploader: IFileUploadStrategy = {
    upload: vi.fn(async () => (uploadOk ? { success: true as const, data: "https://bucket/img.png" } : { success: false as const, error: "s3 down" })),
  }
  const repo: IFormRepository = {
    save: vi.fn(async (p) => (saveOk ? { success: true as const, data: p } : { success: false as const, error: "sp down" })),
  }
  return { captcha, uploader, repo, useCase: new SubmitFormUseCase(captcha, uploader, repo) }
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
