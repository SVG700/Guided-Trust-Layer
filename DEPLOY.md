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

## 3. GitHub: put the code online
Render deploys from a GitHub repository. `.gitignore` already keeps out `backend/.env`, `backend/keys/`,
`backend/gtl.db` and the APK; check `git status` before the first push. A **private** repository works.

## 4. Render: create the service
1. https://render.com → sign up with GitHub → **New → Blueprint** → pick the repository. It reads `render.yaml`.
2. Fill the three secret values:
   - `DATABASE_URL`: the Supabase URI from step 1
   - `GTL_RESEND_API_KEY`: the `re_…` key from `backend/.env`
   - `GTL_REPORT_TO`: the inbox for fraud reports (the e-mail you signed up to Resend with)
3. **Apply**. The first build takes about 5 minutes. Your address: `https://guided-trust-xxxx.onrender.com`.
4. Check: open `https://…onrender.com/api/health` → `{"ok":true,...}`, then open the address itself for the app.

## 5. Point the Android app at Render
```
cd web
VITE_GTL_SERVER=https://guided-trust-xxxx.onrender.com npx vite build && npx cap sync android
cd android && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew assembleDebug
```
APK: `web/android/app/build/outputs/apk/debug/app-debug.apk`. It now works on any network, not just the laptop's Wi-Fi.
(Already-installed apps can also switch: Profile → Server.)

## Before the demo
- **Free Render sleeps after 15 minutes idle** and takes about a minute to wake. Open the address a couple of
  minutes before presenting. Optional: a free uptime monitor (e.g. UptimeRobot) pinging `/api/health` every 5 minutes.
- Supabase free projects pause after a week without use: open the Supabase dashboard if it says "paused".
- Re-running `seed/seed.py` against Supabase resets the demo data (signing keys are kept); run `add_live_shop.py` again after.
