# Design notes

Working notes written while the prototype was first built at the FinTech Innovation Hackathon 2026. They explain why the decision rules, screens and data model look the way they do. Some references (for example `BOOTCAMP_PLAN.md`) point to planning documents that the team keeps private.

| File | What |
|---|---|
| `00-DESIGN.md` | Design overview: features, decision rules, decisions and open items |
| `02-experience.md` | Screens and wording for each trust state |
| `03-build-spec.md` | Build spec: data model, API contracts, decision engine, security must-haves |
| `research-upi-qr-spec.md` | What a `upi://pay` QR contains and what a third-party app can verify |
| `research-ondc-identity.md` | Notes on ONDC and merchant identity |
| `brand/` | Logo, trust-state icons and app icon (SVG sources, PNG exports and `build.py`) |

For how the code works today, read [`../ARCHITECTURE.md`](../ARCHITECTURE.md); where the notes and the code differ, the code is right.
