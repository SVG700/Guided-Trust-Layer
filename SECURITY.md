# Security policy

Guided Trust Layer is a prototype. It has not had an independent security review, and it should not be used to protect real payments.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Report it privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Include:

- what the problem is and which part of the code it affects
- steps to reproduce it, or a proof of concept
- what an attacker could do with it

We will reply within 7 days and keep you updated while we fix it. Once a fix is released we are happy to credit you, unless you prefer not to be named.

## Scope

In scope: the backend (`backend/`), the web and Android apps (`web/`), and the seed and deploy scripts.

Out of scope: the shared demo password in `seed/scenes.json` (it exists for demos; deployments set `GTL_DEMO_LOGINS=0`), issues that need a rooted or already compromised phone, and denial of service against a demo deployment.

## Known limits

These are already known and listed in the README:

- The server trusts the phone's call-state reports (Play Integrity attestation is not yet in place).
- Passkeys are accepted with attestation "none", and Android keys are accepted without checking the Key Attestation chain.
