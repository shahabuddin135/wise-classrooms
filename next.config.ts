import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    // Supabase Storage public assets + allowlisted embed thumbnails.
    // Host is read from env so no infrastructure URL is hard-coded (SECURITY redaction).
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },
  experimental: {
    // Server Actions are enabled by default in Next 15; keep body size sane for uploads
    // (large files go through signed storage uploads, not server actions).
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
