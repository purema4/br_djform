import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { FormRepository } from "@/services/formRepository"
import { resetTokenCache, sharePointListPath } from "@/services/graphClient"
import { jsonResponse } from "./helpers"
import type { FormDataPayload } from "@/types/formdata"

const ENV = {
  AZURE_TENANT_ID: "tenant",
  AZURE_CLIENT_ID: "client",
  AZURE_CLIENT_SECRET: "secret",
  SHAREPOINT_HOSTNAME: "contoso.sharepoint.com",
  SHAREPOINT_SITE_PATH: "/sites/Booking/",
  SHAREPOINT_LIST: "Formulaire inscription DJ",
}

// Display name -> internal name, as SharePoint would return them.
const COLUMNS = [
  { name: "Title", displayName: "Titre" },
  { name: "Title", displayName: "Title" },
  { name: "Event", displayName: "Event" },
  { name: "First_x0020_name", displayName: "First name" },
  { name: "Last_x0020_name_x0028_s_x0029_", displayName: "Last name(s)" },
  { name: "Date_x0020_of_x0020_birth", displayName: "Date of birth" },
  { name: "Email", displayName: "Email" },
  { name: "EPK_x0020_link", displayName: "EPK link" },
  { name: "fileImage", displayName: "fileImage" },
  { name: "Hospitality", displayName: "Hospitality" },
  { name: "Payment_x0020_email", displayName: "Payment email" },
]

const payload: FormDataPayload = {
  artistName: "DJ Ada",
  eventName: "Friday Night",
  firstName: "Ada",
  lastName: "Lovelace",
  dateOfBirth: new Date("1990-05-17T00:00:00.000Z"),
  email: "ada@example.com",
  epkLink: "https://example.com/epk",
  hospitality: "",
  paymentEmail: "pay@example.com",
  fileImage: "https://bucket/img.png",
}

let fetchMock: ReturnType<typeof vi.fn>

function route(handlers: { token?: () => Response; columns?: () => Response; items?: () => Response }) {
  fetchMock.mockImplementation(async (url: string) => {
    if (url.includes("login.microsoftonline.com")) return handlers.token?.() ?? jsonResponse({ access_token: "tok", expires_in: 3600 })
    if (url.includes("/columns")) return handlers.columns?.() ?? jsonResponse({ value: COLUMNS })
    if (url.endsWith("/items")) return handlers.items?.() ?? jsonResponse({ id: "1" }, 201)
    throw new Error(`unexpected fetch ${url}`)
  })
}

beforeEach(() => {
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v)
  fetchMock = vi.fn()
  vi.stubGlobal("fetch", fetchMock)
  vi.spyOn(console, "error").mockImplementation(() => {})
  resetTokenCache()
  FormRepository.resetCache()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("sharePointListPath", () => {
  it("builds a Graph path from hostname, site path and list name", () => {
    expect(sharePointListPath()).toBe("/sites/contoso.sharepoint.com:/sites/Booking:/lists/Formulaire%20inscription%20DJ")
  })

  it("accepts full URLs pasted from the browser", () => {
    vi.stubEnv("SHAREPOINT_HOSTNAME", "https://contoso.sharepoint.com/sites/Booking/")
    vi.stubEnv("SHAREPOINT_SITE_PATH", "https://contoso.sharepoint.com/sites/Booking")
    expect(sharePointListPath()).toBe("/sites/contoso.sharepoint.com:/sites/Booking:/lists/Formulaire%20inscription%20DJ")
  })

  it("fails clearly when configuration is missing", () => {
    vi.stubEnv("SHAREPOINT_LIST", "")
    expect(() => sharePointListPath()).toThrow(/SHAREPOINT_LIST/)
  })
})

describe("FormRepository (SharePoint)", () => {
  it("creates a list item with fields mapped to internal column names", async () => {
    route({})
    const res = await new FormRepository().save(payload)
    expect(res.success).toBe(true)

    const [url, init] = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/items"))!
    expect(url).toBe("https://graph.microsoft.com/v1.0/sites/contoso.sharepoint.com:/sites/Booking:/lists/Formulaire%20inscription%20DJ/items")
    expect(init.method).toBe("POST")
    expect(init.headers.Authorization).toBe("Bearer tok")
    expect(JSON.parse(init.body)).toEqual({
      fields: {
        Title: "DJ Ada",
        Event: "Friday Night",
        First_x0020_name: "Ada",
        Last_x0020_name_x0028_s_x0029_: "Lovelace",
        Date_x0020_of_x0020_birth: "1990-05-17T00:00:00.000Z",
        Email: "ada@example.com",
        EPK_x0020_link: "https://example.com/epk",
        fileImage: "https://bucket/img.png",
        Payment_x0020_email: "pay@example.com",
      },
    })
  })

  it("sends the client secret only to Entra ID, using client credentials", async () => {
    route({})
    await new FormRepository().save(payload)
    for (const [url, init] of fetchMock.mock.calls) {
      const body = String(init?.body ?? "")
      if (String(url).startsWith("https://login.microsoftonline.com/tenant/")) {
        expect(body).toContain("grant_type=client_credentials")
        expect(body).toContain("client_secret=secret")
      } else {
        expect(body).not.toContain("secret")
      }
    }
  })

  it("reuses the access token and column lookup across submissions", async () => {
    route({})
    const repo = new FormRepository()
    await repo.save(payload)
    await repo.save(payload)
    const urls = fetchMock.mock.calls.map(([u]) => String(u))
    expect(urls.filter((u) => u.includes("login.microsoftonline.com"))).toHaveLength(1)
    expect(urls.filter((u) => u.includes("/columns"))).toHaveLength(1)
    expect(urls.filter((u) => u.endsWith("/items"))).toHaveLength(2)
  })

  it("fails without writing when a column is missing from the list", async () => {
    route({ columns: () => jsonResponse({ value: COLUMNS.filter((c) => c.displayName !== "EPK link") }) })
    const res = await new FormRepository().save(payload)
    expect(res).toEqual({ success: false, error: expect.stringContaining("EPK link") })
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/items"))).toBe(false)
  })

  it("returns a failure when Entra ID rejects the credentials", async () => {
    route({ token: () => jsonResponse({ error: "invalid_client", error_description: "bad secret" }, 401) })
    const res = await new FormRepository().save(payload)
    expect(res).toEqual({ success: false, error: expect.stringContaining("bad secret") })
  })

  it("says plainly when the client secret has expired", async () => {
    route({
      token: () =>
        jsonResponse({ error: "invalid_client", error_codes: [7000222], error_description: "AADSTS7000222: The provided client secret keys are expired." }, 401),
    })
    const res = await new FormRepository().save(payload)
    expect(res).toEqual({ success: false, error: expect.stringContaining("client secret has EXPIRED") })
  })

  it("returns a failure when Graph refuses the write", async () => {
    route({ items: () => jsonResponse({ error: { code: "accessDenied" } }, 403) })
    const res = await new FormRepository().save(payload)
    expect(res).toEqual({ success: false, error: expect.stringContaining("403") })
  })
})
