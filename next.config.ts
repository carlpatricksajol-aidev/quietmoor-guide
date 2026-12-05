import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The /proof page reads this file at request time, so it has to ship with the server.
  outputFileTracingIncludes: { "/proof": ["./proof/results.json"] },
};

export default nextConfig;
