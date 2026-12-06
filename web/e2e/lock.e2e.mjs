// End to end: the digital-arrest call lock and the trusted person's fingerprint approval, in headless Chrome with
// virtual fingerprint authenticators (WebAuthn over the DevTools protocol). Each "device" is its own browser context.
//
//   node web/e2e/lock.e2e.mjs [base-url]      default http://localhost:5175
//
// Needs a seeded backend started with GTL_APPROVER_KEY_COOLING_S=0 behind that URL. Never point it at a database
// you care about: it enrols fingerprint keys and makes payments. Speech requests are blocked (no voice credits used).
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = (process.argv[2] ?? "http://localhost:5175").replace(/\/$/, "");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PW = JSON.parse(readFileSync(new URL("../../seed/scenes.json", import.meta.url), "utf8")).demo_password;  // demo accounts only
const PORT = 9400 + Math.floor(Math.random() * 400);
const profile = mkdtempSync(join(tmpdir(), "gtl-e2e-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run",
  "--mute-audio", "--hide-scrollbars", "--window-size=1440,1000",
  // several phones at once, each in its own window: none of them may be treated as hidden or throttled
  "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "about:blank"], { stdio: "ignore" });
let ver;
for (let i = 0; i < 100 && !ver; i++) ver = await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.json()).catch(() => sleep(150));
if (!ver) { console.log("FAIL  start Chrome"); process.exit(1); }
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id) { const p = pending.get(d.id); pending.delete(d.id); return d.error ? p?.rej(new Error(d.error.message)) : p?.res(d.result); }
  // Speech costs credits: every voice / text-to-speech request fails before it leaves the browser.
  if (d.method === "Fetch.requestPaused") send("Fetch.failRequest", { requestId: d.params.requestId, errorReason: "BlockedByClient" }, d.sessionId).catch(() => {});
};
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId }));
  setTimeout(() => pending.has(id) && (pending.delete(id), rej(new Error(`${method}: no answer in 30 s`))), 30_000);
});
setTimeout(() => { console.log("FAIL  the whole run took over 8 minutes"); chrome.kill(); process.exit(1); }, 480_000).unref();

/** A phone or laptop: its own browser context (storage), its own fingerprint sensor. */
async function device(path, name) {
  const { browserContextId } = await send("Target.createBrowserContext", { disposeOnDetach: true });
  const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId, newWindow: true });  // own window: never a hidden tab
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s("Page.enable"); await s("Runtime.enable");
  await s("Fetch.enable", { patterns: [{ urlPattern: "*/api/*voice*" }, { urlPattern: "*/api/*tts*" }, { urlPattern: "*sarvam*" }] });
  await s("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await s("WebAuthn.enable");
  const { authenticatorId } = await s("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal",
    hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await s("Page.navigate", { url: BASE + path });
  const ev = async (expression) => {
    const r = await s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return { name, s, ev, authenticatorId };
}

// pane: an iframe of the lock demo ("payer", "ravi"), or null for the page itself
const doc = (pane) => pane ? `[...document.querySelectorAll("iframe")].find((f) => f.src.includes("pane=${pane}"))?.contentDocument` : "document";
const text = (d, pane) => d.ev(`(${doc(pane)})?.body?.innerText ?? ""`);
async function until(what, f, ms = 15000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) { last = await f().catch((e) => e.message); if (last && last !== "") return last; await sleep(250); }
  throw new Error(`timed out waiting for ${what}`);
}
const see = (d, pane, want, ms) => until(`"${want}" on ${d.name}${pane ? `/${pane}` : ""}`, async () => {
  const t = await text(d, pane);
  // innerText follows CSS: eyebrows are upper-case on screen, so plain strings match in any case
  return want instanceof RegExp ? want.test(t) && t.match(want)[0] : t.toLowerCase().includes(want.toLowerCase());
}, ms);
const gone = (d, pane, want, ms) => until(`"${want}" to go on ${d.name}`, async () => !(await text(d, pane)).includes(want), ms);
/** Click the first visible, enabled button or link whose text contains (or, exact, equals) the label. */
const click = (d, pane, label, { exact = false, scope = "", ms = 15000 } = {}) => until(`button "${label}" on ${d.name}${pane ? `/${pane}` : ""}`, () => d.ev(`(() => {
  const root = ${doc(pane)}; if (!root) return false;
  const want = ${JSON.stringify(label)}, all = [...root.querySelectorAll(${JSON.stringify(scope ? `${scope} button, ${scope} a.btn` : "button, a.btn")})];
  const b = all.find((b) => !b.disabled && b.offsetParent !== null && (${exact} ? b.innerText.trim() === want : b.innerText.includes(want)));
  if (!b) return false; b.scrollIntoView({ block: "center" }); b.click(); return true; })()`), ms);
const type = (d, pane, selector, value) => d.ev(`(() => { const i = (${doc(pane)}).querySelector(${JSON.stringify(selector)});
  if (!i) throw new Error("no field ${selector.replaceAll('"', "'")}");
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${JSON.stringify(value)});
  i.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
/** The API as this pane's signed-in user sees it. */
const api = (d, pane, path, as = pane) => d.ev(`fetch("/api${path}", { headers: { Authorization: "Bearer " + sessionStorage.getItem(${JSON.stringify(as ? `gtl.token.${as}` : "gtl.token")}) } }).then((r) => r.json())`);
// Asha's current lock. An unlocked one leaves Home's list, so fall back to the last one seen.
const myLock = async (d) => {
  const l = (await api(d, "payer", "/locks/mine")).locks[0];
  if (l) { d.lastLock = l.lock_id; return l; }
  return d.lastLock ? api(d, "payer", `/locks/${d.lastLock}`) : undefined;
};
const credentials = async (d) => (await d.s("WebAuthn.getCredentials", { authenticatorId: d.authenticatorId })).credentials;

let n = 0;
const devices = [];
async function step(name, f) {
  n++;
  try {
    const note = await f();
    console.log(`PASS  ${String(n).padStart(2)}  ${name}${typeof note === "string" ? `  (${note})` : ""}`);
  } catch (e) {
    console.log(`FAIL  ${String(n).padStart(2)}  ${name}: ${e.message}`);
    for (const d of devices) {
      const { data } = await d.s("Page.captureScreenshot", { format: "png" }).catch(() => ({}));
      if (data) { const f = join(tmpdir(), `gtl-e2e-fail-${n}-${d.name}.png`); writeFileSync(f, Buffer.from(data, "base64")); console.log(`      screenshot: ${f}`); }
    }
    throw e;
  }
}

let ok = false;
try {
  // ---- 1. A payer names a trusted person; that person accepts on their own phone; the payer can cancel ----
  const meera = await device("/#/login", "meera"), lakshmi = await device("/#/login", "lakshmi");
  devices.push(meera, lakshmi);
  for (const [d, u] of [[meera, "meera"], [lakshmi, "lakshmi"]]) {
    await step(`${u} signs in to the payer app`, async () => {
      await until("sign-in form", () => d.ev(`!!document.querySelector("input[autocomplete=username]")`));
      await d.ev(`document.querySelector("input[autocomplete=username]").closest("details").open = true`);
      await type(d, null, "input[autocomplete=username]", u); await type(d, null, "input[autocomplete=current-password]", PW);
      await click(d, null, "Sign in", { exact: true });
      await until("Home", () => d.ev(`location.hash === "#/" && !!document.querySelector(".tabbar")`));
    });
  }
  await step("meera: Profile shows no trusted person yet", async () => {
    await click(meera, null, "Profile", { scope: ".tabbar" });
    await see(meera, null, "Choose your trusted person");
    await see(meera, null, /Trusted person\s+Not set/i);
  });
  await step("meera: an unknown username gets a plain error", async () => {
    await type(meera, null, "#trusted-person input", "nobody-here");
    await click(meera, null, "Ask them");
    await see(meera, null, "No one uses this app with that username");
  });
  await step("meera names lakshmi: pending until she accepts", async () => {
    await type(meera, null, "#trusted-person input", "lakshmi");
    await click(meera, null, "Ask them");
    await see(meera, null, "Waiting for Lakshmi (senior) to accept on their own phone");
  });
  await step("lakshmi (Kannada): pop-up on Home, accepts on her own phone", async () => {
    await see(lakshmi, null, "Meera (Lakshmi's daughter) ನಿಮ್ಮನ್ನು ನಂಬಿಕೆಯ ವ್ಯಕ್ತಿಯಾಗಿ ಬಯಸುತ್ತಾರೆ");
    await click(lakshmi, null, "ನೋಡಿ ನಿರ್ಧರಿಸಿ", { scope: ".sheet" });
    await click(lakshmi, null, "ಒಪ್ಪಿಕೊಳ್ಳಿ", { exact: true });
    await see(lakshmi, null, "ನೀವು Meera (Lakshmi's daughter) ಅವರ ವಿನಂತಿಯನ್ನು ಒಪ್ಪಿಕೊಂಡಿದ್ದೀರಿ");
  });
  await step("meera sees it accepted, with the 24-hour wait", async () => {
    const t = await see(meera, null, /Lakshmi \(senior\) accepted and can decide from [^.]+\./, 10000);
    await see(meera, null, "Until then a locked payment waits 24 hours after the call.");
    const s = await api(meera, null, "/trusted-person");
    if (s.active !== null || s.change?.status !== "accepted") throw new Error(JSON.stringify(s));
    return t;
  });
  await step("meera cancels the change; lakshmi's card goes away", async () => {
    await click(meera, null, "Cancel this change");
    await gone(meera, null, "accepted and can decide");
    await gone(lakshmi, null, "ಒಪ್ಪಿಕೊಂಡಿದ್ದೀರಿ", 10000);
    if ((await api(meera, null, "/trusted-person")).change !== null) throw new Error("change still open");
  });
  await step("meera asks again, lakshmi says no: meera is told so", async () => {
    await type(meera, null, "#trusted-person input", "lakshmi");
    await click(meera, null, "Ask them");
    await see(meera, null, "Waiting for Lakshmi (senior) to accept");
    await click(lakshmi, null, "ನೋಡಿ ನಿರ್ಧರಿಸಿ", { scope: ".sheet" });
    await click(lakshmi, null, "ನಿರಾಕರಿಸಿ", { exact: true });
    await see(meera, null, "Lakshmi (senior) said no. Choose someone else.", 10000);
  });

  // ---- 2. Locked on a 'CBI' call: hang up, stop, reopen, approve, call-back code, pay ----
  const demo = await device("/#/lock-demo", "lock-demo");  // Asha's phone and Ravi's phone (device 1) side by side
  devices.push(demo);
  await step("lock demo: Asha and Ravi are signed in", async () => {
    await see(demo, "payer", "Scan & Pay", 30000); await see(demo, "ravi", "Scan & Pay", 30000);
  });
  await step("scene 22: payment locked while on the call, no pay button", async () => {
    await click(demo, null, "'CBI officer' on WhatsApp video");
    await see(demo, "payer", "Hang up the call");
    const t = await text(demo, "payer");
    if (/Pay anyway|Continue to pay/.test(t)) throw new Error("a pay button is showing on a lock");
    const l = await myLock(demo);
    if (l.status !== "on_call" || l.contact?.username !== "ravi") throw new Error(JSON.stringify(l));
  });
  await step("Ravi gets a pop-up while Asha is still on the call", () => see(demo, "ravi", "Asha (student) is still on the call"));
  await step("Asha hangs up: the pop-up says so", async () => {
    await click(demo, "payer", "I have hung up");
    await see(demo, "ravi", "Asha (student) has hung up. Call them yourself");
    await see(demo, "payer", "Waiting for your trusted person: Ravi");
  });
  await step("Ravi sees Stop and Approve straight away, no separate setup screen", async () => {
    await click(demo, "ravi", "Review and decide", { scope: ".sheet" });
    await see(demo, "ravi", "Stop this payment with fingerprint");
    await see(demo, "ravi", "I checked. Approve with fingerprint");
  });
  await step("Ravi stops it: the first tap sets up his fingerprint key, then signs", async () => {
    await click(demo, "ravi", "Stop this payment with fingerprint", { scope: `#approval-${(await myLock(demo)).lock_id}` });
    await see(demo, "ravi", "You said stop");
    await see(demo, "payer", "Ravi (Asha's brother) said stop");
    return `${(await credentials(demo)).length} key on this sensor`;
  });
  await step("Ravi reopens it", async () => {
    await click(demo, "ravi", "Reopen and decide again", { scope: `#approval-${(await myLock(demo)).lock_id}` });
    await see(demo, "ravi", "I checked. Approve with fingerprint");
    await see(demo, "payer", "Waiting for your trusted person: Ravi");
  });
  let code;
  await step("Ravi approves with his fingerprint and sees a call-back code", async () => {
    const id = (await myLock(demo)).lock_id;
    await click(demo, "ravi", "I checked. Approve with fingerprint", { scope: `#approval-${id}` });
    code = await until("call-back code", () => demo.ev(`(${doc("ravi")}).querySelector("#approval-${id} .code-big")?.innerText.trim() ?? ""`));
    if (!/^\d{4}$/.test(code)) throw new Error(`code ${code}`);
    if ((await text(demo, "payer")).includes(code)) throw new Error("the payer's screen shows the code");
    return code;
  });
  await step("Asha types a wrong code: refused in plain words", async () => {
    await see(demo, "payer", "will call you and read a 4-digit code");
    await type(demo, "payer", ".code-input", code === "0000" ? "1111" : "0000");
    await click(demo, "payer", "Unlock", { exact: true });
    await see(demo, "payer", "That is not the code they read. Tries left: 4.");
  });
  await step("Asha types the right code: unlocked", async () => {
    await type(demo, "payer", ".code-input", code);
    await click(demo, "payer", "Unlock", { exact: true });
    await see(demo, "payer", "Unlocked by your trusted person. That payment was cancelled");
    if (/Continue to pay|Pay anyway/.test(await text(demo, "payer"))) throw new Error("a pay button after unlock");
  });
  await step("Asha's phone goes back to Home by itself; the blocked payment never goes out", async () => {
    await see(demo, "payer", "Scan & Pay", 10000);
    const l = await myLock(demo);
    if (!l.released) throw new Error(JSON.stringify(l));
    const r = await demo.ev(`fetch("/api/checks/${l.check_id}/approve", { method: "POST", headers: { "content-type": "application/json",
      authorization: "Bearer " + sessionStorage.getItem("gtl.token.payer") },
      body: JSON.stringify({ amount_paise: ${l.amount_paise} }) }).then(r => r.json()).then(j => j.error?.code ?? "PAID")`);
    if (r !== "LOCKED_PAYMENT_CANCELLED") throw new Error("blocked payment was payable: " + r);
    await see(demo, "ravi", "Approved · unlocked");
  });

  // ---- 3. Ravi sets up a second device; the first keeps working ----
  const ravi2 = await device("/?pane=ravi#/", "ravi-laptop");
  devices.push(ravi2);
  await step("second device: Ravi sets up fingerprint approval from Profile", async () => {
    await see(ravi2, null, "Scan & Pay", 30000);
    await click(ravi2, null, "Profile", { scope: ".tabbar" });
    await see(ravi2, null, "You decide on locked payments for Asha (student).");
    await see(ravi2, null, "This phone is not set up yet");
    await click(ravi2, null, "Set up fingerprint approval on this phone");
    await see(ravi2, null, "This phone is set up.");
    const k = await api(ravi2, null, "/approver-keys/me", "ravi");
    if (k.devices < 2) throw new Error(`devices ${k.devices}`);
    await click(ravi2, null, "Home", { scope: ".tabbar" });
    return `${k.devices} devices active`;
  });

  // ---- 4. Ask again: a stop goes back to the trusted person ----
  await step("scene 24: screen shared on the call, locked; Asha hangs up", async () => {
    await click(demo, null, "Screen shared on the call");
    await see(demo, "payer", "Hang up the call");
    await click(demo, "payer", "I have hung up");
    await see(demo, "payer", "Waiting for your trusted person: Ravi");
  });
  await step("first device still works: Ravi stops it with his fingerprint", async () => {
    await click(demo, "ravi", "Review and decide", { scope: ".sheet" });
    const id = (await myLock(demo)).lock_id;
    await click(demo, "ravi", "Stop this payment with fingerprint", { scope: `#approval-${id}` });
    await see(demo, "payer", "Your trusted person said stop");
    await click(ravi2, null, "Later", { scope: ".sheet", ms: 3000 }).catch(() => {});  // the laptop's pop-up for the same request
  });
  await step("Asha asks again too soon: told to wait a minute", async () => {
    await click(demo, "payer", "Ask again: Ravi");
    await see(demo, "payer", "You can ask again one minute after they said stop.");
  });
  await step("a minute later Asha asks again", async () => {
    const decided = Date.parse((await myLock(demo)).decided_at);
    await sleep(Math.max(0, decided + 61_000 - Date.now()));
    await click(demo, "payer", "Ask again: Ravi");
    await see(demo, "payer", "Waiting for your trusted person: Ravi");
  }, 90_000);
  await step("second device: Ravi gets the pop-up again and approves with this laptop's fingerprint", async () => {
    await see(ravi2, null, "Asha (student) has hung up. Call them yourself", 10000);
    await click(ravi2, null, "Review and decide", { scope: ".sheet" });
    const id = (await myLock(demo)).lock_id;
    await click(ravi2, null, "I checked. Approve with fingerprint", { scope: `#approval-${id}` });
    code = await until("call-back code", () => ravi2.ev(`document.querySelector("#approval-${id} .code-big")?.innerText.trim() ?? ""`));
    if (!(await credentials(ravi2))[0]?.signCount) throw new Error("the laptop's key did not sign");
    return code;
  });
  await step("Asha types the new code: unlocked", async () => {
    await see(demo, "payer", "will call you and read a 4-digit code", 10000);
    await type(demo, "payer", ".code-input", code);
    await click(demo, "payer", "Unlock", { exact: true });
    await see(demo, "payer", "Unlocked by your trusted person. That payment was cancelled");
    const l = await myLock(demo);
    if (!l.released || l.approved_with !== "webauthn") throw new Error(JSON.stringify(l));
  });

  // ---- 5. Scene 10: a pause on the call; paying while still on it locks ----
  await step("scene 10 (Kannada): a 30-second pause, not a lock", async () => {
    await click(demo, null, "Coached senior");
    await see(demo, "payer", /R2 ·/);
    if ((await text(demo, "payer")).includes("R2a")) throw new Error("locked straight away");
    await see(demo, "payer", /ಆದರೂ ಪಾವತಿಸಿ · \d+s/);
  });
  await step("after the pause, paying while still on the call locks it", async () => {
    await until("pause to end", async () => !/ಆದರೂ ಪಾವತಿಸಿ · \d+s/.test(await text(demo, "payer")), 40_000);
    await click(demo, "payer", "ಆದರೂ ಪಾವತಿಸಿ", { exact: true });
    await see(demo, "payer", /R2a ·/, 10000);
    const l = await myLock(demo);
    if (l.status !== "on_call" || !l.reasons.includes("STAYED_ON_CALL")) throw new Error(JSON.stringify(l));
  }, 60_000);
  await step("first device: Ravi stops it with his fingerprint while she is still on the call", async () => {
    await see(demo, "ravi", "Asha (student) is still on the call");
    await click(demo, "ravi", "Review and decide", { scope: ".sheet" });
    const id = (await myLock(demo)).lock_id;
    const before = (await credentials(demo))[0].signCount;
    await click(demo, "ravi", "Stop this payment with fingerprint", { scope: `#approval-${id}` });
    await until("declined", async () => (await myLock(demo)).status === "declined");
    if ((await credentials(demo))[0].signCount <= before) throw new Error("the first device's key did not sign");
    if ((await text(demo, "ravi")).includes("I checked. Approve")) throw new Error("approve offered while on the call");
  });
  await step("Ravi reopens it: still on the call, so Asha's step 1 is the current step again", async () => {
    const id = (await myLock(demo)).lock_id;
    await click(demo, "ravi", "Reopen and decide again", { scope: `#approval-${id}` });
    await until("on_call", async () => (await myLock(demo)).status === "on_call");
    // any language: the first step ("hang up") is the current one again
    await until("step 1 current", () => demo.ev(`(${doc("payer")}).querySelector(".lock-steps li:first-child.now") ? "yes" : ""`));
  });
  await step("Ravi rang Asha himself: he confirms the call ended, her 'hang up' step ticks", async () => {
    const id = (await myLock(demo)).lock_id;
    await click(demo, "ravi", "Asha (student) has hung up. I called them myself", { scope: `#approval-${id}` });
    await until("waiting_contact", async () => (await myLock(demo)).status === "waiting_contact");
    await see(demo, "ravi", "I checked. Approve with fingerprint");
  });
  await step("Ravi approves with his fingerprint: Asha moves to the code step, not back to 'hang up'", async () => {
    const id = (await myLock(demo)).lock_id;
    await click(demo, "ravi", "I checked. Approve with fingerprint", { scope: `#approval-${id}` });
    await until("step 2 done, step 3 current", () => demo.ev(`(${doc("payer")}).querySelector(".lock-steps li:nth-child(2).done + li.now") ? "yes" : ""`));
    const code = await until("code", async () => demo.ev(`[...document.querySelectorAll("iframe")].find(f=>f.src.includes("pane=ravi")).contentDocument.querySelector("#approval-${id} .code-big")?.innerText`));
    const l = await myLock(demo);
    if (!l.needs_code || l.status !== "approved") throw new Error(JSON.stringify(l));
    return `code ${code} shown to Ravi`;
  });
  await step("Asha (Kannada) types 5 wrong codes: it stops, said as a stop by wrong codes, not by Ravi", async () => {
    const l = await myLock(demo);
    const wrong = l.lock_id && (await api(demo, "ravi", "/approvals")).approvals.find((a) => a.lock_id === l.lock_id)?.callback_code === "0000" ? "1111" : "0000";
    for (let i = 0; i < 5; i++) {
      await type(demo, "payer", ".code-input", wrong);
      await click(demo, "payer", "ತೆರೆಯಿರಿ", { exact: true });
      await until("try counted", async () => (await myLock(demo)).status === "declined" || (await text(demo, "payer")).includes(`ಉಳಿದ ಪ್ರಯತ್ನಗಳು: ${4 - i}`));
    }
    await see(demo, "payer", "ತಪ್ಪು ಕೋಡ್ 5 ಬಾರಿ ಟೈಪ್ ಮಾಡಲಾಯಿತು");
    const t = await text(demo, "payer");
    if (t.includes("ಉಳಿದ ಪ್ರಯತ್ನಗಳು: 0") || t.includes("too many wrong")) throw new Error("stale or English error on the payer's screen");
    await see(demo, "ravi", "Stopped · wrong codes");
  });
  await step("Ravi reopens it: Asha is back to waiting for him, call already ended", async () => {
    const id = (await myLock(demo)).lock_id;
    await click(demo, "ravi", "Reopen and decide again", { scope: `#approval-${id}` });
    await until("waiting_contact", async () => (await myLock(demo)).status === "waiting_contact");
    await until("step 2 current", () => demo.ev(`(${doc("payer")}).querySelector(".lock-steps li:first-child.done + li.now") ? "yes" : ""`));
  });

  // ---- 6. The stage: scene 23 is a pause, never a lock ----
  const stage = await device("/#/stage", "stage");
  devices.push(stage);
  await step("stage scene 23: 'hang up and pay now', ₹8,000: a pause, no lock", async () => {
    await see(stage, "payer", "Scan & Pay", 30000);
    await stage.ev(`(() => { const s = document.querySelector("select[aria-label='All scenarios']");
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, "23"); s.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
    await see(stage, "payer", /R2 ·/);
    const t = await text(stage, "payer");
    if (t.includes("R2a") || t.includes("Hang up the call")) throw new Error("locked");
  });
  ok = true;
} catch { /* reported above */ } finally {
  ws.close(); chrome.kill();
  await new Promise((r) => (chrome.exitCode !== null ? r() : chrome.once("exit", r)));
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* a temp folder; the OS clears it */ }
}
console.log(ok ? `\nALL ${n} STEPS PASSED` : `\nFAILED at step ${n}`);
process.exit(ok ? 0 : 1);
