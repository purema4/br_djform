import z from "zod"

import { ALLOWED_IMAGE_TYPES, UPLOAD_MAX_BYTES } from "@/lib/image/limits"

// The browser shrinks pictures before sending them, so a real user never hits this cap.
export const MAX_IMAGE_BYTES = UPLOAD_MAX_BYTES
export { ALLOWED_IMAGE_TYPES }

// The browser checks type/size too, but server actions can be called directly, so enforce it here.
const imageFile = z.custom<File>((v) => typeof File !== "undefined" && v instanceof File, "Invalid file")
    .refine((f) => ALLOWED_IMAGE_TYPES.includes(f.type), "Image must be JPG, PNG, GIF, WebP or AVIF")
    .refine((f) => f.size > 0 && f.size <= MAX_IMAGE_BYTES, "Image is too large")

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
