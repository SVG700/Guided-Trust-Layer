# Deploy: Render (app + API) and Supabase (database)

One Render web service serves the payer app and the API from the same address. Supabase holds the database,
including the server's signing keys, so nothing is lost when Render restarts the free service.

## 1. Supabase: create the database
1. https://supabase.com → **New project**. Region: **Mumbai (ap-south-1)**.
   Database password: **letters and numbers only** (symbols would need URL-escaping). Save it.
2. When the project is ready: **Connect** (top bar) → **Session pooler** → copy the URI. It looks like
   `postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`
   Replace `[YOUR-PASSWORD]` (brackets too) with your password.
   Use the *Session pooler*, not "Direct connection": Render has no IPv6, and the direct address is IPv6-only.

## 2. Load the demo data from this laptop (once)
Run from the project folder. This uses the laptop's `backend/keys`, so the cloud server keeps the same
signing key the app is built with.
```
export DATABASE_URL='postgresql://postgres.abcdefgh:PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres'
backend/.venv/bin/python seed/seed.py
backend/.venv/bin/python seed/add_live_shop.py YOUR-UPI-ID "Team Aegis Stall"
unset DATABASE_URL
```
`seed.py` also rewrites `web/src/lib/pubkey.ts` with the public key of the database it seeded. The Supabase key
(`srv-1`) is the canonical one: commit `pubkey.ts` only from a seed against Supabase. After a local seed, check
`git diff web/src/lib/pubkey.ts`; if it changed, `git checkout web/src/lib/pubkey.ts` before committing, or every
signature in the Render app and the APK shows FAILED.

`add_live_shop.py` takes a real UPI ID and writes `seed/qr/live_shop.png`. That image is git-ignored: never commit it,
and never put the real UPI ID in a file.

## 3. GitHub: put the code online
Render deploys from a GitHub repository. `.gitignore` already keeps out `backend/.env`, `backend/keys/`,
`backend/gtl.db`, keys and keystores, `web/.env*`, the live-shop QR and the APK; check `git status` before the first push. A **private** repository works.

## 4. Render: create the service
1. https://render.com → sign up with GitHub → **New → Blueprint** → pick the repository. It reads `render.yaml`.
2. Fill the three secret values:
   - `DATABASE_URL`: the Supabase URI from step 1
   - `GTL_RESEND_API_KEY`: the `re_…` key from `backend/.env`
   - `GTL_REPORT_TO`: the inbox for fraud reports (the e-mail you signed up to Resend with)
   `render.yaml` also sets `GTL_DEMO_LOGINS=0` (staff cannot sign in with the shared demo password) and the
   Dockerfile builds the web app with `VITE_GTL_DEMO_LOGIN=0` (no one-tap logins). Set `GTL_WEBAUTHN_RP_IDS` to
   `localhost,<your-app>.onrender.com` so fingerprint approval works in the browser too.
3. **Apply**. The first build takes about 5 minutes. Your address: `https://guided-trust-xxxx.onrender.com`.
4. Check: open `https://…onrender.com/api/health` → `{"ok":true,...}`, then open the address itself for the app.

## 5. Point the Android app at Render: a release APK
Hand out a **release** build: not debuggable, no WebView inspection, and HTTPS only (a release build refuses plain
`http://` servers, so it cannot be pointed at a laptop). Sign every release with the **same** keystore, or phones
must uninstall to update. Once, on one laptop (keep the file and passwords outside git, in a password manager):
```
keytool -genkeypair -v -keystore ~/gtl-release.jks -alias gtl -keyalg RSA -keysize 4096 -validity 10000
```
Then create `web/android/keystore.properties` (git-ignored):
```
storeFile=/Users/you/gtl-release.jks
storePassword=...
keyAlias=gtl
keyPassword=...
```
Build:
```
cd web
VITE_GTL_SERVER=https://guided-trust-xxxx.onrender.com VITE_GTL_DEMO_LOGIN=0 npx vite build && npx cap sync android
cd android && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew assembleRelease
```
APK: `web/android/app/build/outputs/apk/release/app-release.apk` (`app-release-unsigned.apk` if `keystore.properties`
is missing: that one will not install). It works on any network.
A phone that has the old debug APK must uninstall it first (different signature).

The laptop demo (API on `http://<laptop-ip>:8000`) needs the **debug** build: `./gradlew assembleDebug` →
`app/build/outputs/apk/debug/app-debug.apk`. Debug builds allow plain HTTP; use them only on a network you trust.
(Installed apps can switch server: Profile → Server. The choice is remembered.)

## Before the demo
- **Free Render sleeps after 15 minutes idle** and takes about a minute to wake. Open the address a couple of
  minutes before presenting. Optional: a free uptime monitor (e.g. UptimeRobot) pinging `/api/health` every 5 minutes.
- Supabase free projects pause after a week without use: open the Supabase dashboard if it says "paused".
- Re-running `seed/seed.py` against Supabase resets the demo data (signing keys are kept); run `add_live_shop.py` again after.

## After a change to the database models
There are no migrations yet: the server creates missing tables at start but never changes existing ones. If a
deploy adds or changes a column or constraint in `backend/app/models.py`, the Render service fails with errors like
`UndefinedColumn` until Supabase is rebuilt. Rebuild it right after the deploy (this wipes the demo data, keeps the keys):
```
export DATABASE_URL='postgresql://...'   # the Supabase URI
backend/.venv/bin/python seed/seed.py && backend/.venv/bin/python seed/add_live_shop.py YOUR-UPI-ID "Team Aegis Stall"
unset DATABASE_URL
```
Check `git diff <last-deployed-commit> -- backend/app/models.py` before each deploy to know.
