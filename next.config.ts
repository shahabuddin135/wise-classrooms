import type { NextConfig } from "next";

/**
 * Headers for every response.
 *
 * The CSP here is deliberately narrow: it forbids framing (clickjacking — the
 * settings and account-deletion pages must never load inside another site),
 * plugins, <base> hijacking and off-site form posts. It does not restrict
 * scripts, images or embeds, which would need nonces for the inline theme
 * script and an allowlist for every media host a teacher can link.
 */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The agent's live checks run a second dev server beside yours, on its own
  // port and build folder, so the two never write into each other's .next
  // (scripts/e2e-agent.mjs --standin). Unset, this is the usual .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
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
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async redirects() {
    // The create page moved when the product stopped calling classrooms
    // "portals" (MEMORY D48). Old bookmarks and installed apps still land.
    return [{ source: "/portals/new", destination: "/classrooms/new", permanent: true }];
  },
  experimental: {
    // Server Actions are enabled by default in Next 15; keep body size sane for uploads
    // (large files go through signed storage uploads, not server actions).
    serverActions: { bodySizeLimit: "2mb" },
    // Keep visited pages in the client router cache briefly, so going back and
    // forth between sections is instant instead of a server round-trip each
    // time. Mutations revalidate their paths, which clears this cache too.
    staleTimes: { dynamic: 30, static: 180 },
  },
};

export default nextConfig;
