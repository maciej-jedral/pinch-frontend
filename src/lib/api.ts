/** The API as the browser reaches it (spec 0005); inlined at build time. */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Server side, the API as the frontend's server reaches it. */
export const BACKEND_INTERNAL_URL =
  process.env.BACKEND_INTERNAL_URL ?? "http://backend:8000";

/** Longer than the backend's own limits on its calls to the chef's provider; then the chef counts as off. */
export const CHEF_TIMEOUT_MS = 45_000;
