import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app is largely per-request (live "today", realtime rooms), so we opt
  // out of the experimental cache-components / PPR model to keep data fetching
  // straightforward. Can be revisited later with explicit "use cache".

  // Dev-only: allow loading dev resources when the app is opened via 127.0.0.1
  // as well as localhost (handy for testing two players as separate origins).
  // Has no effect in production.
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
