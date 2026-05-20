import fs from "node:fs";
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
  const emailInput = page.getByPlaceholder("Email");
  const passwordInput = page.getByPlaceholder("Password");
  await expect(emailInput).toBeVisible();
  await expect(passwordInput).toBeVisible();
  await emailInput.fill(email);
  await passwordInput.fill(password);
  await expect(emailInput).toHaveValue(email);
  await expect(passwordInput).toHaveValue(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(expectedText)).toBeVisible();
}

async function expectOk(response, label) {
  if (!response.ok()) {
    throw new Error(`${label} failed: HTTP ${response.status()} ${await response.text()}`);
  }
  return response.json();
}

async function expectEventuallyOk(requestFactory, label, attempts = 3) {
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const response = await requestFactory();
    if (response.ok()) {
      return response.json();
    }
    const body = await response.text();
    lastError = new Error(`${label} failed: HTTP ${response.status()} ${body}`);
    if (response.status() < 500) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 300));
  }
  throw lastError ?? new Error(`${label} failed`);
}

async function expectNoHorizontalOverflow(page) {
  const metrics = await page.evaluate(() => ({
    bodyWidth: document.body.scrollWidth,
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(Math.max(metrics.bodyWidth, metrics.documentWidth)).toBeLessThanOrEqual(metrics.viewportWidth + 2);
}

test.describe("Phase 2 smoke tests", () => {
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
    await expect(page.locator("#rsvp").getByText(/event[s]? selected, 0 guests counted/i)).toBeVisible();
    await page.getByPlaceholder("Full name").fill(buildUniqueValue("Smoke RSVP Guest"));
    await page.getByPlaceholder("Phone number").fill("3125550101");
    await page.getByPlaceholder("Email (optional)").fill(`smoke-rsvp-${Date.now()}@example.com`);

    const countInputs = page.locator('#rsvp input[type="number"]');
    const totalCountInputs = await countInputs.count();
    for (let index = 0; index < totalCountInputs; index += 1) {
      await countInputs.nth(index).fill(index % 2 === 0 ? "1" : "0");
    }
    await expect(page.locator("#rsvp").getByText(/event[s]? selected, [1-9]\d* guest[s]? counted/i)).toBeVisible();

    await page.getByRole("button", { name: "Submit RSVP" }).click();

    await expect(page.getByText("RSVP Submitted")).toBeVisible();
    await expect(page.getByRole("button", { name: "Close" })).toBeVisible();
  });

  test("guest can upload a photo", async ({ page }) => {
    await page.goto(`/${micrositeSlug}#guest-uploads`, { waitUntil: "domcontentloaded" });
    await unlockMicrositeIfNeeded(page);

    await page.getByPlaceholder("Your name (optional)").fill("Smoke Upload Guest");
    await page.getByTestId("guest-upload-library-input").setInputFiles(uploadFixturePath);
    await page.getByRole("button", { name: /Upload .*Photo/i }).click();

    const uploadSection = page.locator("#guest-uploads");
    await expect(uploadSection.getByText("Upload progress")).toBeVisible();
    await expect(
      uploadSection.getByText("Photos uploaded successfully. Thanks for sharing your celebration moments.")
    ).toBeVisible();
  });

  test("guest mobile flows stay constrained and self-explanatory", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chrome", "Mobile ergonomics guardrail.");

    await page.goto(`/${micrositeSlug}`, { waitUntil: "domcontentloaded" });
    const accessInput = page.getByPlaceholder("Access code");
    if ((await accessInput.count()) && (await accessInput.first().isVisible())) {
      await accessInput.first().fill("not-the-code");
      await page.getByRole("button", { name: "Unlock" }).click();
      await expect(page.getByRole("alert")).toContainText(/fresh invite|latest code/i);
    }
    await unlockMicrositeIfNeeded(page);
    await expectNoHorizontalOverflow(page);

    const rsvpSection = page.locator("#rsvp");
    await rsvpSection.scrollIntoViewIfNeeded();
    await expect(page.getByRole("heading", { name: "RSVP" })).toBeVisible();
    await page.getByRole("button", { name: "YES, WITH JOY" }).click();
    await expect(rsvpSection.getByText(/event[s]? selected, 0 guests counted/i)).toBeVisible();
    await expect(rsvpSection.getByText("Events selection")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const gallerySection = page.locator("#gallery");
    await gallerySection.scrollIntoViewIfNeeded();
    const galleryLink = gallerySection.locator('a[href*="/gallery/"]').first();
    await expect(galleryLink).toBeVisible();
    await galleryLink.click();
    await expect(page.getByRole("link", { name: "Back to microsite" })).toBeVisible();
    await expect(page.getByText(/[1-9]\d* photo[s]?/i).first()).toBeVisible();
    await page.getByRole("button", { name: /Gallery image 1/i }).click();
    await expect(page.getByRole("link", { name: "Download photo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Share photo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Close photo preview" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Previous photo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Next photo" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: "Close photo preview" }).click();
    await page.getByRole("link", { name: "Back to microsite" }).click();
    await expect(page.locator("#gallery")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto(`/${micrositeSlug}#guest-uploads`, { waitUntil: "domcontentloaded" });
    await unlockMicrositeIfNeeded(page);
    const uploadSection = page.locator("#guest-uploads");
    await expect(uploadSection.getByRole("button", { name: /Photo Library/i })).toBeVisible();
    await expect(uploadSection.getByRole("button", { name: /Camera/i })).toBeVisible();
    await expect(page.getByTestId("guest-upload-library-input")).toHaveAttribute("multiple", "");
    await expect(page.getByTestId("guest-upload-camera-input")).toHaveAttribute("capture", "environment");
    await expect(uploadSection.getByText("Add a few images at a time")).toBeVisible();
    await expect(uploadSection.getByRole("button", { name: "Retry Failed Uploads" })).toBeDisabled();
    await expectNoHorizontalOverflow(page);
  });

  test("guest mobile upload failure is recoverable", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chrome", "Mobile upload recovery guardrail.");

    await page.route("**/api/images/guest-upload", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Temporary upload service interruption" }),
      });
    });

    await page.goto(`/${micrositeSlug}#guest-uploads`, { waitUntil: "domcontentloaded" });
    await unlockMicrositeIfNeeded(page);

    const uploadSection = page.locator("#guest-uploads");
    await page.getByPlaceholder("Your name (optional)").fill("Weak Network Guest");
    await page.getByTestId("guest-upload-library-input").setInputFiles(uploadFixturePath);
    await page.getByRole("button", { name: /Upload .*Photo/i }).click();

    await expect(uploadSection.getByText("Upload finished with issues")).toBeVisible();
    await expect(uploadSection.getByText(/Temporary upload service interruption/i)).toBeVisible();
    await expect(uploadSection.getByRole("button", { name: "Retry Failed Uploads" })).toBeEnabled();
    await uploadSection.getByRole("button", { name: "Retry Failed Uploads" }).click();
    await expect(uploadSection.getByText("Queued for retry.")).toBeVisible();
    await expect(uploadSection.getByText("Failed uploads moved back into the queue.")).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test("admin can sign in and save notification settings", async ({ page }) => {
    await signIn(page, "/admin/login", adminEmail, sharedPassword, /Admin Dashboard/i);

    await expect(page.getByText("System Health")).toBeVisible();
    await expect(page.getByText("Operational Signals")).toBeVisible();

    const notificationToggle = page.getByLabel("Guest: RSVP confirmation");
    await notificationToggle.check();
    await page.getByRole("button", { name: "Save Notification Settings" }).click();

    await expect(page.getByText("Notification settings updated.")).toBeVisible();
  });

  test("couple can sign in and save dashboard changes", async ({ page }) => {
    await signIn(page, "/couple/login", coupleEmail, sharedPassword, /Microsite Preview/i);

    await expect(page.getByText("Launch Readiness")).toBeVisible();
    await expect(page.getByText("What Guests See Now")).toBeVisible();
    await expect(page.getByText("What Needs Attention Now")).toBeVisible();
    await expect(page.getByText("Run The Microsite From Here")).toBeVisible();
    await expect(page.getByText("Preview Change Summary")).toBeVisible();

    const nextLocation = buildUniqueValue("Chicago smoke review");
    const storySection = page.locator("section").filter({ has: page.getByRole("heading", { name: "Story" }) });
    await storySection.getByLabel("Location").fill(nextLocation);
    await expect(page.getByText("Unsaved Change Summary")).toBeVisible();
    await page.getByRole("button", { name: "Save Changes" }).click();

    await expect(page.getByText("All changes saved.")).toBeVisible();
    await expect(page.getByText("Refresh needed", { exact: true })).toBeVisible();
  });

  test("photographer can sign in and save website settings", async ({ page }) => {
    await signIn(
      page,
      "/photographer/login",
      photographerEmail,
      sharedPassword,
      /Wedding Projects Dashboard/i
    );

    await expect(page.getByText("Gallery Delivery Review")).toBeVisible();
    await expect(page.getByText("Release Confirmation")).toBeVisible();
    await expect(page.getByText("Project Delivery Status")).toBeVisible();
    await expect(page.getByText("Delivery Next Actions")).toBeVisible();

    await page.getByRole("button", { name: "My Website" }).click();
    await page.getByPlaceholder("Your photography tagline").fill(buildUniqueValue("Premium smoke tagline"));
    await page.getByRole("button", { name: "Save Photographer Website" }).click();

    await expect(page.getByText("Photographer website settings saved.")).toBeVisible();
  });

  test("release drift appears in the admin gallery delivery timeline", async ({ page }) => {
    await signIn(
      page,
      "/photographer/login",
      photographerEmail,
      sharedPassword,
      /Wedding Projects Dashboard/i
    );

    const microsites = await expectEventuallyOk(
      () => page.request.get("/api/photographer/backend/microsites/mine"),
      "List photographer microsites"
    );
    const microsite = microsites.find((row) => row.slug === micrositeSlug) || microsites[0];
    expect(microsite, "A seeded photographer microsite is required").toBeTruthy();

    const galleryTitle = buildUniqueValue("Smoke Delivery Timeline");
    const gallery = await expectOk(
      await page.request.post("/api/photographer/backend/galleries", {
        data: {
          microsite_id: microsite.id,
          title: galleryTitle,
          is_public: true,
        },
      }),
      "Create smoke delivery gallery"
    );

    const uploadedImage = await expectOk(
      await page.request.post("/api/photographer/backend/images/upload", {
        multipart: {
          gallery_id: String(gallery.id),
          file: {
            name: "hero.jpg",
            mimeType: "image/jpeg",
            buffer: fs.readFileSync(uploadFixturePath),
          },
        },
      }),
      "Upload smoke delivery image"
    );

    await expectOk(
      await page.request.patch(`/api/photographer/backend/galleries/${gallery.id}`, {
        data: { cover_image_id: uploadedImage.id },
      }),
      "Set smoke gallery cover"
    );

    await expectOk(
      await page.request.post(`/api/photographer/backend/galleries/${gallery.id}/release`, {
        data: { release_note: "Smoke handoff checkpoint." },
      }),
      "Release smoke gallery"
    );

    await expectOk(
      await page.request.patch(`/api/photographer/backend/images/${uploadedImage.id}/labels`, {
        data: { is_family: true },
      }),
      "Create post-release delivery drift"
    );

    await signIn(page, "/admin/login", adminEmail, sharedPassword, /Admin Dashboard/i);

    const deliveryTimeline = page.locator("article").filter({
      has: page.getByText("Gallery Delivery Timeline"),
    });
    await expect(deliveryTimeline.getByRole("heading", { name: galleryTitle })).toBeVisible();
    await expect(deliveryTimeline.getByText("Needs Review")).toBeVisible();
    await expect(deliveryTimeline.getByText("Changes since release")).toBeVisible();
    await expect(deliveryTimeline.getByText("Family: +1")).toBeVisible();
    await expect(deliveryTimeline.getByText("Gallery released")).toBeVisible();
    await expect(deliveryTimeline.getByText("Image labels updated")).toBeVisible();
    await expect(deliveryTimeline.getByText("Image uploaded")).toBeVisible();
  });
});
