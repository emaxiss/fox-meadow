import puppeteer from "puppeteer";
import { mkdirSync, readdirSync } from "fs";
import { join } from "path";

const url = process.argv[2] || "http://localhost:3000";
const label = process.argv[3] || "";

const dir = "./temporary-screenshots";
mkdirSync(dir, { recursive: true });

const existing = readdirSync(dir).filter((f) => f.startsWith("screenshot-"));
const nextNum =
  existing.reduce((max, f) => {
    const match = f.match(/screenshot-(\d+)/);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 0) + 1;

const suffix = label ? `-${label}` : "";
const filename = `screenshot-${nextNum}${suffix}.png`;
const filepath = join(dir, filename);

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
// Wait for content to render (SSE keeps connection open so networkidle never fires)
await new Promise((r) => setTimeout(r, 5000));
await page.screenshot({ path: filepath, fullPage: false });
await browser.close();

console.log(`Saved: ${filepath}`);
