// Throwaway test server (web/e2e): its own dependency cache, so it never disturbs the dev server on :5174.
import base from "./vite.config";
export default { ...base, cacheDir: "node_modules/.vite-e2e" };
