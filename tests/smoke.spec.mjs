import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "playwright/test";

const micrositeSlug = process.env.SMOKE_MICROSITE_SLUG || "sudharshan-weds-renusree";
const micrositeAccessCode = process.env.SMOKE_ACCESS_CODE || "";
const adminEmail = process.env.SMOKE_ADMIN_EMAIL || "admin@fotryx.com";
const coupleEmail = process.env.SMOKE_COUPLE_EMAIL || "couple@fotryx.com";
const photographerEmail = process.env.SMOKE_PHOTOGRAPHER_EMAIL || "studio@fotryx.com";
const sharedPassword = process.env.SMOKE_SHARED_PASSWORD || "change-me-now";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadFixturePath = path.resolve(__dirname, "../public/images/hero.jpg");

function buildUniqueValue(prefix) {
  return `${prefix}-${Date.now()}`;
}

async function unlockMicrositeIfNeeded(page) {
  const accessInput = page.getByPlaceholder("Access code");
  if (!(await accessInput.count())) {
    return;
  }
  if (!(await accessInput.first().isVisible())) {
    return;
  }
  if (!micrositeAccessCode) {
    throw new Error(
      "Microsite access code is required for this smoke test run. Set SMOKE_ACCESS_CODE."
    );
  }
  await accessInput.first().fill(micrositeAccessCode);
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(accessInput.first()).toBeHidden();
}

async function signIn(page, path, email, password, expectedText) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(expectedText)).toBeVisible();
}

test.describe("Phase 1 smoke tests", () => {
  test("guest can load the microsite and open a gallery", async ({ page }) => {
    await page.goto(`/${micrositeSlug}`, { waitUntil: "domcontentloaded" });
    await unlockMicrositeIfNeeded(page);

    await expect(page.locator("#rsvp")).toBeVisible();
    await expect(page.getByRole("heading", { name: "RSVP" })).toBeVisible();

    const galleryLink = page.locator('a[href*="/gallery/"]').first();
    await expect(galleryLink).toBeVisible();
    await galleryLink.click();

    await expect(page).toHaveURL(new RegExp(`/${micrositeSlug}/gallery/\\d+$`));
    await expect(page.getByRole("link", { name: "Back to microsite" })).toBeVisible();
  });

  test("guest can submit an RSVP", async ({ page }) => {
    await page.goto(`/${micrositeSlug}#rsvp`, { waitUntil: "domcontentloaded" });
    await unlockMicrositeIfNeeded(page);

    await page.getByRole("button", { name: "YES, WITH JOY" }).click();
    await page.getByPlaceholder("Full name").fill(buildUniqueValue("Smoke RSVP Guest"));
    await page.getByPlaceholder("Phone number").fill("3125550101");
    await page.getByPlaceholder("Email (optional)").fill(`smoke-rsvp-${Date.now()}@example.com`);

    const countInputs = page.locator('#rsvp input[type="number"]');
    const totalCountInputs = await countInputs.count();
    for (let index = 0; index < totalCountInputs; index += 1) {
      await countInputs.nth(index).fill(index % 2 === 0 ? "1" : "0");
    }

    await page.getByRole("button", { name: "Submit RSVP" }).click();

    await expect(page.getByText("RSVP Submitted")).toBeVisible();
    await expect(page.getByRole("button", { name: "Close" })).toBeVisible();
  });

  test("guest can upload a photo", async ({ page }) => {
    await page.goto(`/${micrositeSlug}#guest-uploads`, { waitUntil: "domcontentloaded" });
    await unlockMicrositeIfNeeded(page);

    await page.getByPlaceholder("Your name (optional)").fill("Smoke Upload Guest");
    await page.locator('#guest-uploads input[type="file"]').setInputFiles(uploadFixturePath);
    await page.getByRole("button", { name: /Upload .*Photo/i }).click();

    await expect(
      page.getByText("Photos uploaded successfully. Thanks for sharing your celebration moments.")
    ).toBeVisible();
  });

  test("admin can sign in and save notification settings", async ({ page }) => {
    await signIn(page, "/admin/login", adminEmail, sharedPassword, /Admin Dashboard/i);

    const notificationToggle = page.getByLabel("Guest: RSVP confirmation");
    await notificationToggle.check();
    await page.getByRole("button", { name: "Save Notification Settings" }).click();

    await expect(page.getByText("Notification settings updated.")).toBeVisible();
  });

  test("couple can sign in and save dashboard changes", async ({ page }) => {
    await signIn(page, "/couple/login", coupleEmail, sharedPassword, /Microsite Preview/i);

    const nextLocation = buildUniqueValue("Chicago smoke review");
    const storySection = page.locator("section").filter({ has: page.getByRole("heading", { name: "Story" }) });
    await storySection.getByLabel("Location").fill(nextLocation);
    await page.getByRole("button", { name: "Save Changes" }).click();

    await expect(page.getByText("All changes saved.")).toBeVisible();
  });

  test("photographer can sign in and save website settings", async ({ page }) => {
    await signIn(
      page,
      "/photographer/login",
      photographerEmail,
      sharedPassword,
      /Wedding Projects Dashboard/i
    );

    await page.getByRole("button", { name: "My Website" }).click();
    await page.getByPlaceholder("Your photography tagline").fill(buildUniqueValue("Premium smoke tagline"));
    await page.getByRole("button", { name: "Save Photographer Website" }).click();

    await expect(page.getByText("Photographer website settings saved.")).toBeVisible();
  });
});
