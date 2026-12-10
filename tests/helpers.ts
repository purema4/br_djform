import type { FormData } from "@/types/formdata"

export function validInput(overrides: Partial<FormData> = {}): FormData {
  return {
    firstName: "Ada",
    lastName: "Lovelace",
    artistName: "DJ Ada",
    eventName: "Friday Night",
    dateOfBirth: new Date("1990-05-17T00:00:00.000Z"),
    email: "ada@example.com",
    paymentEmail: "pay@example.com",
    epkLink: "https://example.com/epk",
    hospitality: "Water",
    captchaToken: "token",
    ...overrides,
  }
}

export function imageFile(type = "image/png", size = 1024, name = "photo.png") {
  return new File([new Uint8Array(size)], name, { type })
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
}
