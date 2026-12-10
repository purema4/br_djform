import { describe, expect, it } from "vitest"
import { formDataSchema, MAX_IMAGE_BYTES } from "@/schema/formDataSchema"
import { imageFile, validInput } from "./helpers"

describe("formDataSchema", () => {
  it("accepts a valid submission without an image", () => {
    expect(formDataSchema.safeParse(validInput()).success).toBe(true)
  })

  it("accepts a valid image", () => {
    expect(formDataSchema.safeParse(validInput({ fileImage: imageFile() })).success).toBe(true)
  })

  it.each([
    ["non-image type", imageFile("text/html", 100, "x.html")],
    ["svg (can carry scripts)", imageFile("image/svg+xml", 100, "x.svg")],
    ["oversized image", imageFile("image/png", MAX_IMAGE_BYTES + 1)],
    ["empty file", imageFile("image/png", 0)],
  ])("rejects %s", (_, file) => {
    expect(formDataSchema.safeParse(validInput({ fileImage: file })).success).toBe(false)
  })

  it("rejects a non-File value posing as fileImage", () => {
    const fake = { type: "image/png", size: 10, name: "x.png" } as unknown as File
    expect(formDataSchema.safeParse(validInput({ fileImage: fake })).success).toBe(false)
  })

  it.each(["javascript:alert(1)", "ftp://example.com/x", "not a url"])("rejects EPK link %s", (epkLink) => {
    expect(formDataSchema.safeParse(validInput({ epkLink })).success).toBe(false)
  })

  it.each(["email", "paymentEmail"] as const)("rejects invalid %s", (field) => {
    expect(formDataSchema.safeParse(validInput({ [field]: "nope" })).success).toBe(false)
  })

  it("rejects blank names and overlong fields", () => {
    expect(formDataSchema.safeParse(validInput({ firstName: "   " })).success).toBe(false)
    expect(formDataSchema.safeParse(validInput({ artistName: "x".repeat(101) })).success).toBe(false)
    expect(formDataSchema.safeParse(validInput({ hospitality: "x".repeat(2001) })).success).toBe(false)
  })

  it("requires a captcha token", () => {
    expect(formDataSchema.safeParse(validInput({ captchaToken: "" })).success).toBe(false)
  })
})
