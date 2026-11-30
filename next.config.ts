import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app is largely per-request (live "today", realtime rooms), so we opt
  // out of the experimental cache-components / PPR model to keep data fetching
  // straightforward. Can be revisited later with explicit "use cache".
};

export default nextConfig;
