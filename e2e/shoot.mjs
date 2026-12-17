// Öffnet die App mit einer Test-Session (gegen mock-supabase.mjs) und macht Screenshots.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.env.OUT ?? "/tmp/shots";
const SUB = process.env.MOCK_USER ?? "11111111-1111-4111-8111-111111111111";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: SUB, role: "authenticated", aud: "authenticated", iat: now, exp: now + 86400, session_id: "s1" })}.c2ln`;
const session = { access_token: token, refresh_token: "r", token_type: "bearer", expires_in: 86400, expires_at: now + 86400, user: { id: SUB, aud: "authenticated", role: "authenticated", email: "x@firma.ch", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" } };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: Number(process.env.DSF ?? 1), locale: "de-CH" });
if (!process.env.LOGGED_OUT) {
  await ctx.addCookies([{ name: "sb-localhost-auth-token", value: "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"), url: BASE }]);
}
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !/WebSocket|realtime/i.test(m.text()) && errors.push(m.text()));

const steps = JSON.parse(process.env.STEPS ?? '[["goto","/"],["shot","home"]]');
for (const [op, a, b] of steps) {
  if (op === "goto") await page.goto(BASE + a, { waitUntil: "networkidle" });
  if (op === "shot") await page.screenshot({ path: `${OUT}/${a}.png`, fullPage: !!b });
  if (op === "click") await page.click(a);
  if (op === "type") await page.keyboard.type(a);
  if (op === "press") await page.keyboard.press(a);
  if (op === "fill") await page.fill(a, b);
  if (op === "wait") await page.waitForTimeout(Number(a));
  if (op === "text") console.log("TEXT", a, JSON.stringify((await page.locator(a).first().innerText()).slice(0, 400)));
  if (op === "url") console.log("URL", page.url());
}
console.log("ERRORS", JSON.stringify(errors));
await browser.close();
