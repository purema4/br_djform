import z from "zod"

export const formDataSchema = z.object({
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    artistName: z.string().min(1).max(100),
    eventName: z.string().min(1).max(100),
    dateOfBirth: z.date(),
    email: z.string().email(),
    paymentEmail: z.string().email(),
    epkLink: z.string().url(),
    hospitality: z.string().optional(),
    fileImage: z.custom<File>().optional(),
    captchaToken: z.string()
})