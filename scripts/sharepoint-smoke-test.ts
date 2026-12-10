// End-to-end check of the SharePoint write path: creates one clearly-marked test item with the
// same field mapping the form uses, reads it back, then deletes it.
// Usage: npx tsx --env-file=.env scripts/sharepoint-smoke-test.ts

import { FormRepository } from "../services/formRepository"
import { graphRequest, sharePointListPath } from "../services/graphClient"
import type { FormDataPayload } from "../types/formdata"

const payload: FormDataPayload = {
  artistName: "TEST - delete me",
  eventName: "TEST - automated smoke test",
  firstName: "Test",
  lastName: "Smoke",
  dateOfBirth: new Date("2000-01-01T12:00:00.000Z"),
  email: "test@example.com",
  paymentEmail: "test@example.com",
  epkLink: "https://example.com/epk",
  hospitality: "Smoke test, safe to delete",
  fileImage: "https://example.com/test.jpg",
}

async function main() {
  const list = sharePointListPath()
  const fields = await new FormRepository().toFields(payload)

  const created = await graphRequest<{ id: string }>(`${list}/items`, { method: "POST", body: { fields } })
  console.log(`created item ${created.id}`)

  try {
    const read = await graphRequest<{ fields: Record<string, unknown> }>(`${list}/items/${created.id}?$expand=fields`)
    let ok = true
    for (const [column, expected] of Object.entries(fields)) {
      const actual = String(read.fields[column] ?? "")
      // SharePoint returns dates normalised to "...Z" without milliseconds
      const match = column.toLowerCase().includes("birth") ? actual.slice(0, 10) === expected.slice(0, 10) : actual === expected
      console.log(`${match ? "ok  " : "DIFF"} ${column}: ${actual}`)
      ok &&= match
    }
    console.log(ok ? "all fields round-tripped" : "some fields differ (see DIFF lines)")
  } finally {
    await graphRequest(`${list}/items/${created.id}`, { method: "DELETE" })
    console.log(`deleted item ${created.id}`)
  }

  try {
    await graphRequest(`${list}/items/${created.id}`)
    console.log("WARNING: item still exists after delete")
    process.exitCode = 1
  } catch (e) {
    if (e instanceof Error && e.message.includes(" 404 ")) console.log("confirmed gone (404)")
    else throw e
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
