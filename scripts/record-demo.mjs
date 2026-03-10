import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const slug = process.env.DEMO_SLUG || "sudharshan-weds-renusree";
const baseUrl = process.env.DEMO_BASE_URL || "http://127.0.0.1:3000";
const targetUrl = process.env.DEMO_URL || `${baseUrl}/${slug}`;
const accessCode = process.env.DEMO_ACCESS_CODE || "SR2026";
const outputDir = path.resolve(process.cwd(), "artifacts");
const outputFile = path.join(outputDir, "site-demo.webm");

fs.mkdirSync(outputDir, { recursive: true });
if (fs.existsSync(outputFile)) fs.unlinkSync(outputFile);

async function settle(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: {
    dir: outputDir,
    size: { width: 1440, height: 900 },
  },
});
const page = await context.newPage();

try {
  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 90000 });
  await settle(1200);

  // Handle private access gate when microsite is private.
  const accessInput = page.locator('input[placeholder="Access code"]');
  if ((await accessInput.count()) > 0 && (await accessInput.first().isVisible())) {
    await accessInput.first().fill(accessCode);
    await page.getByRole("button", { name: "Unlock" }).click();
    await settle(1200);
  }

  // Hero hold.
  await settle(1200);

  // Smooth walkthrough using section anchors where available.
  const sections = ["#countdown", "#story", "#events", "#gallery", "#rsvp", "#wishes", "#share"];
  for (const selector of sections) {
    const exists = await page.locator(selector).count();
    if (exists > 0) {
      await page.evaluate((sel) => {
        document.querySelector(sel)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, selector);
      await settle(1400);
    }
  }

  // Extra slow scroll near end.
  await page.mouse.wheel(0, 900);
  await settle(1000);
  await page.mouse.wheel(0, -600);
  await settle(1000);
} finally {
  await context.close();
  await browser.close();
}

const videoFile = fs
  .readdirSync(outputDir)
  .filter((name) => name.endsWith(".webm"))
  .map((name) => path.join(outputDir, name))
  .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];

if (!videoFile) {
  throw new Error("No recorded video file was generated.");
}

fs.renameSync(videoFile, outputFile);
console.log(`Demo video saved: ${outputFile}`);

