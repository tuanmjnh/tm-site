import path from "node:path";
import type { NextConfig } from "next";

const firebaseProjectId =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || null;

function resolveNextDistDir(): string | undefined {
  const raw = process.env.TM_NEXT_DIST_DIR?.trim();
  if (!raw) return undefined;
  const normalized = raw.replace(/\\/g, "/").replace(/\/+$/, "");
  if (
    path.isAbsolute(normalized) ||
    normalized.includes("..") ||
    !/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(normalized)
  ) {
    throw new Error(`Invalid TM_NEXT_DIST_DIR: "${raw}"`);
  }
  return normalized;
}

const nextDistDir = resolveNextDistDir();

const configuredMediaHosts = (process.env.TM_ADMIN_MEDIA_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  {
    protocol: "https",
    hostname: "lh3.googleusercontent.com",
    port: "",
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "res.cloudinary.com",
    port: "",
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "images.unsplash.com",
    port: "",
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "plus.unsplash.com",
    port: "",
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "images.pexels.com",
    port: "",
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "down-vn.img.susercontent.com",
    port: "",
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "product.hstatic.net",
    port: "",
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "hanvico.com.vn",
    port: "",
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "hanvico.net",
    port: "",
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "nemkimcuong.vn",
    port: "",
    pathname: "/**",
  },
  ...configuredMediaHosts.map((hostname) => ({
    protocol: "https" as const,
    hostname,
    port: "",
    pathname: "/**",
  })),
  {
    protocol: "https",
    hostname: "**",
    port: "",
    pathname: "/**",
  },
];

function resolveAllowedDevOrigins(): string[] {
  const origins = new Set<string>(["**.run.app", "127.0.0.1"]);

  for (const rawUrl of [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL]) {
    if (!rawUrl) continue;
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      if (host) origins.add(host);
    } catch {
      // ignore invalid URL
    }
  }

  for (const entry of (process.env.TM_ALLOWED_DEV_ORIGINS ?? "").split(",")) {
    const cleaned = entry.trim().toLowerCase();
    if (cleaned) origins.add(cleaned);
  }

  return Array.from(origins);
}

const allowedDevOrigins = resolveAllowedDevOrigins();

const nextConfig: NextConfig = {
  ...(nextDistDir ? { distDir: nextDistDir } : {}),
  allowedDevOrigins,
  reactStrictMode: true,
  devIndicators: false,
  typescript: {
    ignoreBuildErrors: false,
  },
  turbopack: {},
  images: {
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 480, 640, 768, 1024, 1280, 1536, 1920, 2048],
    imageSizes: [64, 96, 128, 256, 384],
    qualities: [65, 75, 82, 85, 92],
    minimumCacheTTL: 3600,
    remotePatterns,
  },
  async rewrites() {
    return [
      ...(firebaseProjectId
        ? [
            {
              source: "/__/auth/:path*",
              destination: `https://${firebaseProjectId}.firebaseapp.com/__/auth/:path*`,
            },
          ]
        : []),
      {
        source: "/manifest.json",
        destination: "/manifest.webmanifest",
      },
    ];
  },
  async redirects() {
    return [
      { source: "/old-shop", destination: "/products", permanent: true },
      { source: "/san-pham", destination: "/products", permanent: true },
      {
        source: "/san-pham/:slug",
        destination: "/categories/:slug",
        permanent: true,
      },
      {
        source: "/danh-muc/:slug",
        destination: "/categories/:slug",
        permanent: true,
      },
      { source: "/blog", destination: "/articles", permanent: true },
      { source: "/blog/:path*", destination: "/articles", permanent: true },
      { source: "/tin-tuc", destination: "/articles", permanent: true },
      {
        source: "/tin-tuc/huong-dan",
        destination: "/articles?format=guide",
        permanent: false,
      },
      {
        source: "/tin-tuc/:slug",
        destination: "/content/:slug",
        permanent: true,
      },
      {
        source: "/huong-dan",
        destination: "/articles?format=guide",
        permanent: false,
      },
      { source: "/gioi-thieu", destination: "/about", permanent: true },
      { source: "/lien-he", destination: "/contact", permanent: true },
      { source: "/contact-us", destination: "/contact", permanent: true },
      { source: "/ho-tro", destination: "/contact", permanent: false },
      {
        source: "/bao-hanh",
        destination: "/content/chinh-sach-bao-hanh",
        permanent: true,
      },
      {
        source: "/chinh-sach-bao-hanh",
        destination: "/content/chinh-sach-bao-hanh",
        permanent: true,
      },
      {
        source: "/privacy",
        destination: "/content/chinh-sach-bao-mat",
        permanent: false,
      },
      {
        source: "/chinh-sach-bao-mat",
        destination: "/content/chinh-sach-bao-mat",
        permanent: true,
      },
      {
        source: "/terms",
        destination: "/content/dieu-khoan-su-dung",
        permanent: false,
      },
      {
        source: "/dieu-khoan-su-dung",
        destination: "/content/dieu-khoan-su-dung",
        permanent: true,
      },
      { source: "/khuyen-mai-tet", destination: "/products", permanent: false },
      { source: "/orders", destination: "/orders/lookup", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  output: "standalone",
  serverExternalPackages: ["mongoose", "mongodb"],
  transpilePackages: ["motion"],
  webpack: (config, { dev }) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === "true") {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
