import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Prepared pages contain show times. After a day without visitors they are built again first.
  expireTime: 60 * 60 * 24,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [60, 75],
    // Posters and stills only change together with their file name.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  // Addresses of the first version. There is one hall and there are no offers or accounts.
  redirects: async () => [
    { source: "/screens/:path*", destination: "/hall", permanent: true },
    { source: "/offers/:path*", destination: "/#prices", permanent: true },
    { source: "/events/:path*", destination: "/", permanent: true },
    { source: "/account/:path*", destination: "/tickets", permanent: true },
    { source: "/login", destination: "/tickets", permanent: true },
    { source: "/contact", destination: "/visit", permanent: true },
    { source: "/refunds", destination: "/help", permanent: true },
  ],
};

export default nextConfig;
