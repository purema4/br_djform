// export type FormData =  {
//     firstName: string
//     lastName: string
//     artistName: string
//     eventName: string
//     dateOfBirth: Date | undefined
//     email: string
//     paymentEmail: string
//     epkLink: string
//     hospitality: string
//     fileImage: File | undefined
//     captchaToken: string
// }

import z from "zod"


export type FormData = z.infer<typeof import("../schema/formDataSchema").formDataSchema>

// export interface FormDataPayload {
//     firstName: string
//     lastName: string
//     artistName: string
//     eventName: string
//     dateOfBirth: Date | undefined
//     email: string
//     paymentEmail: string
//     epkLink: string
//     hospitality: string
//     fileImage: string | undefined
// }


export type FormDataPayload = Omit<FormData, "fileImage" | "captchaToken"> & { fileImage?: string }