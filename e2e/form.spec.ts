import sharp from "sharp"
import { test, expect, EVENTS } from "./fixtures"

test.beforeEach(async ({ page }) => {
  await page.goto("/")
  await expect(page.getByLabel(/First Name/)).toBeVisible()
})

test("renders every field", async ({ page }) => {
  for (const label of [/First Name/, /Last Name/, /Artist Name/, /^Email/, /Payment Email/, /EPK Link/]) {
    await expect(page.getByLabel(label).first()).toBeVisible()
  }
  await expect(page.getByRole("button", { name: /Submit Registration/ })).toBeEnabled()
})

test("icons render (lucide-react)", async ({ page }) => {
  // Calendar icon in the date button and upload icon in the image drop zone.
  const icons = page.locator("form svg")
  expect(await icons.count()).toBeGreaterThanOrEqual(2)
  for (const icon of await icons.all()) {
    if (!(await icon.isVisible())) continue
    const box = await icon.boundingBox()
    expect(box!.width).toBeGreaterThan(8)
    expect(box!.height).toBeGreaterThan(8)
  }
})

test("date of birth can be picked from the calendar (react-day-picker)", async ({ page }) => {
  const trigger = page.getByRole("button", { name: /June 15th, 2026/ })
  await trigger.click()

  const calendar = page.getByRole("dialog")
  await expect(calendar).toBeVisible()
  await calendar.getByRole("combobox", { name: /year/i }).selectOption("1995")
  await calendar.getByRole("combobox", { name: /month/i }).selectOption({ label: "Mar" })
  await calendar.getByRole("button", { name: /March 14th, 1995/ }).click()

  await expect(calendar).toBeHidden()
  await expect(page.getByRole("button", { name: /March 14th, 1995/ })).toBeVisible()
})

test("future dates are disabled in the calendar", async ({ page }) => {
  await page.getByRole("button", { name: /June 15th, 2026/ }).click()
  const calendar = page.getByRole("dialog")
  await calendar.getByRole("combobox", { name: /year/i }).selectOption("2026")
  await calendar.getByRole("combobox", { name: /month/i }).selectOption({ label: "Jun" })
  await expect(calendar.getByRole("button", { name: /June 20th, 2026/ })).toBeDisabled()
  await expect(calendar.getByRole("button", { name: /June 10th, 2026/ })).toBeEnabled()
})

test("events dropdown lists upcoming events", async ({ page }) => {
  await page.locator("#event").click()
  for (const e of EVENTS) await expect(page.getByRole("option", { name: e.name })).toBeVisible()
  await page.getByRole("option", { name: EVENTS[1].name }).click()
  await expect(page.locator("#event")).toContainText(EVENTS[1].name)
})

test("payment email mirrors email while 'same as email' is checked", async ({ page }) => {
  await page.getByLabel(/^Email/).fill("dj@example.com")
  await expect(page.getByLabel(/Payment Email/)).toHaveValue("dj@example.com")
  await expect(page.getByLabel(/Payment Email/)).toBeDisabled()
})

test("empty submit shows validation errors and does not submit", async ({ page }) => {
  let posted = false
  page.on("request", (r) => {
    if (r.method() === "POST") posted = true
  })
  await page.getByRole("button", { name: /Submit Registration/ }).click()
  await expect(page.locator("#firstName-error")).toBeVisible()
  await expect(page.locator("#artistName-error")).toBeVisible()
  await expect(page.locator("#epkLink-error")).toBeVisible()
  expect(posted).toBe(false)
})

test("a huge photo is shrunk in the browser before upload", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "heavy; desktop only")
  // 6000x4000 high-detail JPEG (~25 MB): far over the old 5 MB limit.
  const { width, height } = { width: 6000, height: 4000 }
  const raw = Buffer.alloc(width * height * 3)
  for (let i = 0; i < raw.length; i++) raw[i] = (i * 2654435761) >>> 24
  const big = await sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 95 }).toBuffer()

  await page.locator("#artistImage").setInputFiles({ name: "huge.jpg", mimeType: "image/jpeg", buffer: big })
  const preview = page.getByAltText("Artist preview")
  await expect(preview).toBeVisible({ timeout: 60_000 })

  const info = await preview.evaluate(async (img: HTMLImageElement) => {
    const blob = await (await fetch(img.src)).blob()
    const bmp = await createImageBitmap(blob)
    return { type: blob.type, size: blob.size, w: bmp.width, h: bmp.height }
  })
  expect(big.length).toBeGreaterThan(5 * 1024 * 1024)
  expect(info.type).toBe("image/jpeg")
  expect(Math.max(info.w, info.h)).toBeLessThanOrEqual(2560)
  expect(info.size).toBeLessThanOrEqual(4.5 * 1024 * 1024)
})

test("a non-image file is refused with a clear message", async ({ page }) => {
  await page.locator("#artistImage").setInputFiles({ name: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<html>nope</html>") })
  await expect(page.getByText(/could not be read/)).toBeVisible()
  await expect(page.getByAltText("Artist preview")).toHaveCount(0)
})

test.describe("visual", () => {
  test("form layout", async ({ page }) => {
    await expect(page).toHaveScreenshot("form.png", { fullPage: true })
  })

  test("calendar open", async ({ page }) => {
    await page.getByRole("button", { name: /June 15th, 2026/ }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await expect(page).toHaveScreenshot("calendar.png")
  })

  test("validation errors", async ({ page }) => {
    await page.getByRole("button", { name: /Submit Registration/ }).click()
    await expect(page.locator("#firstName-error")).toBeVisible()
    await expect(page).toHaveScreenshot("errors.png", { fullPage: true })
  })
})
