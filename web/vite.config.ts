import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";

// HTTPS so a phone allows camera, mic and WebCrypto. /api goes to FastAPI on :8000.
export default defineConfig({
  plugins: [react(), ...(process.env.GTL_HTTP ? [] : [basicSsl()])], // GTL_HTTP=1 for desktop testing only
  server: { proxy: { "/api": process.env.GTL_API ?? "http://127.0.0.1:8000" }, fs: { allow: [".."] } }, // ../seed/scenes.json holds the demo QR strings
});
