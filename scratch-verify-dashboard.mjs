import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage();

page.on("console", (msg) => console.log("[console]", msg.type(), msg.text()));
page.on("pageerror", (err) => console.log("[pageerror]", err.message));

await page.goto("http://localhost:5173/login");
await page.getByLabel(/email/i).fill(process.env.HD_EMAIL);
await page.getByLabel(/password/i).fill(process.env.HD_PASSWORD);
await page.getByRole("button", { name: /sign in/i }).click();

await page.waitForURL("http://localhost:5173/");
await page.waitForTimeout(1500);

await page.screenshot({ path: "scratch-dashboard.png", fullPage: true });
console.log("saved screenshot");

await browser.close();
