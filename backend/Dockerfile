# One container: builds the web app, then serves it and the API from the same address (Render, or docker compose).
FROM node:22-alpine AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web ./
COPY seed /app/seed
# Empty server address: the page calls /api on its own origin.
# No one-tap demo logins in a deployed build (the server also refuses the shared demo password: GTL_DEMO_LOGINS=0).
ARG VITE_GTL_DEMO_LOGIN=0
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend backend
COPY seed seed
COPY --from=web /app/web/dist web/dist
WORKDIR /app/backend
# The database is seeded once from a laptop (see DEPLOY.md), so the signing keys match web/src/lib/pubkey.ts.
# --proxy-headers: behind Render's proxy, rate limits must see the caller's IP, not the proxy's.
CMD exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'
