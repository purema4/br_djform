export interface FormData {
    firstName: string
    lastName: string
    artistName: string
    eventName: string
    dateOfBirth: Date | undefined
    email: string
    paymentEmail: string
    epkLink: string
    hospitality: string
    fileImage: File | undefined
    captchaToken: string
}

export interface FormDataPayload {
    firstName: string
    lastName: string
    artistName: string
    eventName: string
    dateOfBirth: Date | undefined
    email: string
    paymentEmail: string
    epkLink: string
    hospitality: string
    fileImage: string
}