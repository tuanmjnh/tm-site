import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function resolveFirebaseProjectId(): string {
  const fromEnv = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    const raw = fs.readFileSync(
      path.join(process.cwd(), "firebase-applet-config.json"),
      "utf8"
    );
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId?.trim()) return parsed.projectId.trim();
  } catch {
    // Fallback to provisioned projectId if config cannot be read at load time
  }
  return "sage-balancer-kc62s";
}

const firebaseProjectId = resolveFirebaseProjectId();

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

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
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
      {
        source: "/__/auth/:path*",
        destination: `https://${firebaseProjectId}.firebaseapp.com/__/auth/:path*`,
      },
      {
        source: "/manifest.json",
        destination: "/manifest.webmanifest",
      },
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
