import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Brings files of its own that have to stay where they are.
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: {
    // Uploads in the admin panel. Vercel takes no more than this either.
    serverActions: { bodySizeLimit: "4.5mb" },
    // Two tests with a database each share one build, so neither may leave its pages in there.
    isrFlushToDisk: process.env.PAGES_IN_MEMORY !== "1",
  },
  outputFileTracingIncludes: { "/**": ["./.cluster/*"] },
  // Prepared pages contain show times. After a day without visitors they are built again first.
  expireTime: 60 * 60 * 24,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [60, 75],
    // Pictures of people who sign in.
    remotePatterns: [{ protocol: "https", hostname: "lh3.googleusercontent.com" }],
    // Posters and stills only change together with their file name.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        // The payment company checks which site somebody comes from, so the origin has to be sent.
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        // The camera reads tickets at the door.
        {
          key: "Permissions-Policy",
          value: "camera=(self), microphone=(), geolocation=()",
        },
      ],
    },
  ],
  // Addresses of the first version.
  redirects: async () => [
    { source: "/screens/:path*", destination: "/hall", permanent: true },
    { source: "/events/:path*", destination: "/", permanent: true },
    { source: "/account/:path*", destination: "/tickets", permanent: true },
    { source: "/login", destination: "/tickets", permanent: true },
    { source: "/contact", destination: "/visit", permanent: true },
    { source: "/refunds", destination: "/help", permanent: true },
  ],
};

export default nextConfig;
