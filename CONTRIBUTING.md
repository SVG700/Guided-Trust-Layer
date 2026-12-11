# Contributing to Guided Trust Layer

Thanks for helping. This project checks who a UPI payee is before the payer types their PIN, and locks payments during "digital arrest" scam calls. Bug reports, fixes, tests, translations and documentation are all welcome.

## Before you start

- For anything bigger than a small fix, open an issue first and describe what you want to change, so we can agree on the approach before you spend time on it.
- Security problems go through [SECURITY.md](SECURITY.md), not public issues.
- By contributing you agree that your work is licensed under the [Apache License 2.0](LICENSE), and you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Set up

You need Python 3.12 and Node.js 22 or newer.

```bash
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && cd ..
backend/.venv/bin/python seed/seed.py      # creates a fresh demo database and signing keys
cd web && npm install && cd ..
```

Run the API and the web app in two terminals:

```bash
cd backend && .venv/bin/uvicorn app.main:app --port 8000
cd web && npm run dev
```

The [README](README.md#run) covers phones, the Android app and optional settings (`backend/.env.example`).

## Checks to run before a pull request

```bash
backend/.venv/bin/pytest -q tests          # backend tests
cd web && npx tsc                          # type check
cd web && node --test tests/               # voice-matching tests (Node 23+)
```

CI runs the backend tests and the type check on every pull request.

`seed/seed.py` rewrites the pinned public key in `web/src/lib/pubkey.ts`. Don't commit that change unless your pull request is about keys.

## Pull requests

1. Fork the repo and create a branch from `main`.
2. Keep each pull request to one change. Add or update tests for any change to the decision engine (`backend/app/engine.py`), payments or the call lock.
3. Write commit messages that say what changed and why, in plain words.
4. Fill in the pull request template, including how you tested it.

## Ground rules for this codebase

- **Never commit secrets or personal data.** No `.env` files, keys, keystores, real UPI IDs, phone numbers or screenshots with real names. `.gitignore` covers the usual files; check `git status` before you commit.
- **Don't overclaim.** The app must never say a payee is "safe", and must never claim to verify UPI QR signatures. Verdict wording lives in `backend/app/texts.py`.
- **Location stays on the phone.** The server only receives yes/no answers about place, never coordinates.
- **Translations.** English, Hindi and Kannada strings are in `web/src/apps/customer/i18n.ts` and `backend/app/texts.py`. Native-speaker reviews of the Hindi and Kannada wording are especially welcome.

## Good first contributions

- Native-speaker review of the Hindi and Kannada text.
- Running the PostgreSQL path (`docker compose up`) end to end and fixing what breaks.
- Play Integrity attestation for call reports from the Android app.
- Checking the Android Key Attestation chain for trusted-person keys.
