import { test as base, expect } from "@playwright/test"

export const EVENTS = [
  { name: "Jan 8 - Test Night", date: "2026-07-08T00:00:00.000Z", id: "evt-1" },
  { name: "Jan 23 - Showcase", date: "2026-07-23T00:00:00.000Z", id: "evt-2" },
]

// "Today" for every test, so the calendar, disabled future dates and screenshots never drift.
export const NOW = new Date("2026-06-15T12:00:00-04:00")

export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.clock.setFixedTime(NOW)
    // Deterministic data: never hit Google Calendar or hCaptcha from tests.
    await page.route("**/api/events", (route) => route.fulfill({ json: EVENTS }))
    await page.route(/hcaptcha\.com/, (route) => route.fulfill({ status: 200, contentType: "application/javascript", body: "" }))
    await provide(page)
  },
})

export { expect }
