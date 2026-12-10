import z from "zod"

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"]
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

// The browser checks type/size too, but server actions can be called directly, so enforce it here.
const imageFile = z.custom<File>((v) => typeof File !== "undefined" && v instanceof File, "Invalid file")
    .refine((f) => ALLOWED_IMAGE_TYPES.includes(f.type), "Image must be JPG, PNG, GIF or WebP")
    .refine((f) => f.size > 0 && f.size <= MAX_IMAGE_BYTES, "Image must be less than 5MB")

export const formDataSchema = z.object({
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    artistName: z.string().trim().min(1).max(100),
    eventName: z.string().trim().min(1).max(200),
    dateOfBirth: z.date(),
    email: z.string().email().max(254),
    paymentEmail: z.string().email().max(254),
    epkLink: z.string().url().max(2000).refine((u) => /^https?:\/\//i.test(u), "EPK link must be http(s)"),
    hospitality: z.string().max(2000).optional(),
    fileImage: imageFile.optional(),
    captchaToken: z.string().min(1).max(10000)
})
