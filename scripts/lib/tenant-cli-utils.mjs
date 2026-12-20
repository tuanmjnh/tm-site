import fs from 'node:fs';
import path from 'node:path';

export const TENANT_CODE_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const TENANT_CODE_MAX_LENGTH = 48;
export const TENANT_SUFFIX_REGEX = /-(admin|cms|website|web)$/;

export const LOGO_CANDIDATES = [
  'logo.svg',
  'logo.png',
  'logo.webp',
  'logo.jpg',
  'logo.jpeg',
];

export const GENERATED_ASSET_FILES = [
  'apple-touch-icon.png',
  'pwa-192.png',
  'pwa-384.png',
  'pwa-512.png',
  'pwa-maskable-192.png',
  'pwa-maskable-512.png',
  'favicon.ico',
  'favicon.svg',
];

export const BRAND_ENV_KEYS = {
  name: 'TM_BRAND_NAME',
  shortName: 'TM_BRAND_SHORT_NAME',
  tagline: 'TM_BRAND_TAGLINE',
  description: 'TM_BRAND_DESCRIPTION',
  primaryColor: 'TM_PRIMARY_COLOR',
  accentColor: 'TM_ACCENT_COLOR',
  backgroundColor: 'TM_BG_COLOR',
  themeColor: 'TM_THEME_COLOR',
  gradientFrom: 'TM_GRADIENT_FROM',
  gradientTo: 'TM_GRADIENT_TO',
  monogram: 'TM_BRAND_MONOGRAM',
};

export const DEFAULT_BRAND_META = {
  name: 'TM-Site',
  shortName: 'TM-Site',
  tagline: 'Thiết bị kiến trúc & không gian làm việc tinh gọn',
  description:
    'Cửa hàng trực tuyến chính hãng đồng bộ dữ liệu công khai từ TM-Admin.',
  primaryColor: '#4f46e5',
  accentColor: '#38bdf8',
  backgroundColor: '#0b101d',
  themeColor: '#0b101d',
  gradientFrom: '#0f172a',
  gradientTo: '#312e81',
  monogram: 'TM',
};

export function sanitizeTenantCode(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > TENANT_CODE_MAX_LENGTH) return null;
  if (!TENANT_CODE_REGEX.test(trimmed)) return null;
  return trimmed;
}

export function stripTenantSuffix(tenantCode) {
  const valid = sanitizeTenantCode(tenantCode);
  if (!valid || !TENANT_SUFFIX_REGEX.test(valid)) return null;
  return sanitizeTenantCode(valid.replace(TENANT_SUFFIX_REGEX, ''));
}

export function resolveRequestedTenantCode(explicitCode, env = process.env) {
  for (const candidate of [explicitCode, env.TM_TENANT_CODE, env.TENANT_ID]) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return sanitizeTenantCode(candidate) ?? 'default';
    }
  }
  return 'default';
}

export function getTenantsRoot(cwd = process.cwd()) {
  return path.join(cwd, 'public', 'tenants');
}

export function isSafeChildDir(rootDir, segment) {
  const valid = sanitizeTenantCode(segment);
  if (!valid) return false;
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, valid);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) return false;
  try {
    return fs.statSync(resolvedTarget).isDirectory();
  } catch {
    return false;
  }
}

export function resolveTenantDir(tenantsRoot, rawCode) {
  const cleanId = sanitizeTenantCode(rawCode) ?? 'default';
  const strippedCode = stripTenantSuffix(cleanId);

  if (cleanId !== 'default' && isSafeChildDir(tenantsRoot, cleanId)) {
    return {
      tenantCode: cleanId,
      tenantDir: cleanId,
      strippedCode,
      dirPath: path.join(tenantsRoot, cleanId),
    };
  }

  if (
    strippedCode &&
    strippedCode !== 'default' &&
    isSafeChildDir(tenantsRoot, strippedCode)
  ) {
    return {
      tenantCode: cleanId,
      tenantDir: strippedCode,
      strippedCode,
      dirPath: path.join(tenantsRoot, strippedCode),
    };
  }

  return {
    tenantCode: cleanId,
    tenantDir: 'default',
    strippedCode,
    dirPath: path.join(tenantsRoot, 'default'),
  };
}

export function listTenantDirs(tenantsRoot = getTenantsRoot()) {
  if (!fs.existsSync(tenantsRoot)) return [];
  return fs
    .readdirSync(tenantsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && sanitizeTenantCode(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => {
      if (a === 'default') return -1;
      if (b === 'default') return 1;
      return a.localeCompare(b);
    });
}

export function findSourceLogo(tenantsRoot, tenantDir) {
  const dirs = tenantDir === 'default' ? ['default'] : [tenantDir, 'default'];
  for (const dir of dirs) {
    if (!isSafeChildDir(tenantsRoot, dir)) continue;
    for (const filename of LOGO_CANDIDATES) {
      const fullPath = path.join(tenantsRoot, dir, filename);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        return { dir, filename, fullPath };
      }
    }
  }
  return null;
}

export function readBrandJson(filePath) {
  try {
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const out = {};
    for (const key of Object.keys(BRAND_ENV_KEYS)) {
      const val = parsed[key];
      if (typeof val === 'string' && val.trim().length > 0) {
        out[key] = val.trim();
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function readBrandEnvOverrides(env = process.env) {
  const out = {};
  for (const [key, envName] of Object.entries(BRAND_ENV_KEYS)) {
    const val = env[envName];
    if (typeof val === 'string' && val.trim().length > 0) {
      out[key] = val.trim();
    }
  }
  return out;
}

export function mergeBrandMeta(...layers) {
  const out = { ...DEFAULT_BRAND_META };
  for (const layer of layers) {
    if (!layer) continue;
    for (const key of Object.keys(BRAND_ENV_KEYS)) {
      const val = layer[key];
      if (typeof val === 'string' && val.trim().length > 0) {
        out[key] = val.trim();
      }
    }
  }
  return out;
}

export function parseEnvFile(content) {
  const result = {};
  const lines = String(content).split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const line = trimmed.startsWith('export ')
      ? trimmed.slice(7).trim()
      : trimmed;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = line.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;

    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      const quote = value[0];
      value = value.slice(1, -1);
      if (quote === '"') {
        value = value
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\r')
          .replace(/\\t/g, '\t')
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, '\\');
      }
    } else {
      const hashIdx = value.indexOf(' #');
      if (hashIdx >= 0) {
        value = value.slice(0, hashIdx).trim();
      }
    }

    result[key] = value;
  }

  return result;
}

export function getEnvLayerFiles(cwd, tenantCode) {
  const validCode = sanitizeTenantCode(tenantCode) ?? 'default';
  const strippedCode = stripTenantSuffix(validCode);
  const names = ['.env', '.env.local'];

  if (strippedCode && strippedCode !== 'default' && strippedCode !== validCode) {
    names.push(`.env.${strippedCode}`);
  }
  if (validCode !== 'default') {
    names.push(`.env.${validCode}`);
  }

  return names.map((name) => ({ name, fullPath: path.join(cwd, name) }));
}

export function loadLayeredEnv({
  cwd = process.cwd(),
  tenantCode = 'default',
  baseEnv = process.env,
} = {}) {
  const validCode = sanitizeTenantCode(tenantCode) ?? 'default';
  const strippedCode = stripTenantSuffix(validCode);
  const files = getEnvLayerFiles(cwd, validCode);

  const fileVars = {};
  const loadedFiles = [];

  for (const file of files) {
    if (!fs.existsSync(file.fullPath)) continue;
    try {
      const parsed = parseEnvFile(fs.readFileSync(file.fullPath, 'utf8'));
      Object.assign(fileVars, parsed);
      loadedFiles.push(file.name);
    } catch {
      // Ignore unreadable optional env files
    }
  }

  const env = { ...fileVars };
  for (const [k, v] of Object.entries(baseEnv)) {
    if (v !== undefined) {
      env[k] = v;
    }
  }

  return {
    tenantCode: validCode,
    strippedCode,
    loadedFiles,
    env,
  };
}

export function parseHexColor(hex, fallback = '#0b101d') {
  const raw = (typeof hex === 'string' ? hex.trim() : '') || fallback;
  const match = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return parseHexColor(fallback, '#0b101d');
  let digits = match[1];
  if (digits.length === 3) {
    digits = digits
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  return {
    r: parseInt(digits.slice(0, 2), 16),
    g: parseInt(digits.slice(2, 4), 16),
    b: parseInt(digits.slice(4, 6), 16),
    alpha: 1,
  };
}

export function computeSvgDensity(svgInput, targetSize = 512) {
  const text = Buffer.isBuffer(svgInput) ? svgInput.toString('utf8') : String(svgInput);
  const openTagMatch = text.match(/<svg\b[^>]*>/i);
  const openTag = openTagMatch ? openTagMatch[0] : '';

  let width = 0;
  let height = 0;

  const viewBoxMatch = openTag.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (viewBoxMatch) {
    const parts = viewBoxMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map((n) => Number.parseFloat(n));
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3])) {
      width = Math.abs(parts[2]);
      height = Math.abs(parts[3]);
    }
  }

  if (width <= 0 || height <= 0) {
    const wMatch = openTag.match(/\bwidth\s*=\s*["']\s*([0-9.]+)/i);
    const hMatch = openTag.match(/\bheight\s*=\s*["']\s*([0-9.]+)/i);
    if (wMatch) width = Number.parseFloat(wMatch[1]) || 0;
    if (hMatch) height = Number.parseFloat(hMatch[1]) || 0;
  }

  const maxDim = Math.max(width, height, 1);
  if (width <= 0 && height <= 0) {
    return Math.min(1200, Math.max(72, Math.ceil((targetSize / 64) * 72)));
  }

  const scale = (targetSize * 2) / maxDim;
  const density = Math.ceil(72 * scale);
  return Math.min(2400, Math.max(72, density));
}

export function encodeMultiSizeIco(pngFrames) {
  const count = pngFrames.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const frame of pngFrames) {
    const entry = Buffer.alloc(16);
    const dim = frame.size >= 256 ? 0 : frame.size;
    entry.writeUInt8(dim, 0);
    entry.writeUInt8(dim, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(frame.buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += frame.buffer.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngFrames.map((f) => f.buffer)]);
}

export function wrapPngInSvg(pngBuffer, size = 128) {
  const b64 = pngBuffer.toString('base64');
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`,
    `  <image href="data:image/png;base64,${b64}" width="${size}" height="${size}" />`,
    `</svg>`,
    '',
  ].join('\n');
}

export async function generateTenantAssets({
  cwd = process.cwd(),
  tenantId = 'default',
  env = process.env,
}) {
  const validId = sanitizeTenantCode(tenantId);
  if (!validId) {
    throw new Error(
      `Invalid tenant id "${tenantId}". Must match ${TENANT_CODE_REGEX} (max ${TENANT_CODE_MAX_LENGTH} chars).`
    );
  }

  const tenantsRoot = getTenantsRoot(cwd);
  const targetDir = path.join(tenantsRoot, validId);
  if (!isSafeChildDir(tenantsRoot, validId)) {
    throw new Error(`Tenant directory not found: public/tenants/${validId}`);
  }

  const sourceLogo = findSourceLogo(tenantsRoot, validId);
  if (!sourceLogo) {
    throw new Error(
      `No source logo found for tenant "${validId}" (expected one of: ${LOGO_CANDIDATES.join(', ')}).`
    );
  }

  const { default: sharp } = await import('sharp');

  const defaultBrand = readBrandJson(path.join(tenantsRoot, 'default', 'brand.json'));
  const tenantBrand =
    validId !== 'default'
      ? readBrandJson(path.join(targetDir, 'brand.json'))
      : {};
  const brand = mergeBrandMeta(
    DEFAULT_BRAND_META,
    defaultBrand,
    tenantBrand,
    readBrandEnvOverrides(env)
  );

  const logoBuffer = fs.readFileSync(sourceLogo.fullPath);
  const isSvg = sourceLogo.filename.toLowerCase().endsWith('.svg');
  const bgRgb = parseHexColor(brand.backgroundColor, '#0b101d');

  const renderIcon = async ({ size, paddingRatio, background }) => {
    const padPx = Math.max(0, Math.round(size * paddingRatio));
    const innerSize = Math.max(1, size - padPx * 2);
    const inputOptions = isSvg
      ? { density: computeSvgDensity(logoBuffer, innerSize) }
      : undefined;

    const resized = await sharp(logoBuffer, inputOptions)
      .resize(innerSize, innerSize, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();

    return sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background,
      },
    })
      .composite([{ input: resized, gravity: 'centre' }])
      .png({ compressionLevel: 9 })
      .toBuffer();
  };

  const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

  const outputs = {
    'apple-touch-icon.png': await renderIcon({
      size: 180,
      paddingRatio: 0.04,
      background: bgRgb,
    }),
    'pwa-192.png': await renderIcon({
      size: 192,
      paddingRatio: 0.04,
      background: transparent,
    }),
    'pwa-384.png': await renderIcon({
      size: 384,
      paddingRatio: 0.04,
      background: transparent,
    }),
    'pwa-512.png': await renderIcon({
      size: 512,
      paddingRatio: 0.04,
      background: transparent,
    }),
    'pwa-maskable-192.png': await renderIcon({
      size: 192,
      paddingRatio: 0.16,
      background: bgRgb,
    }),
    'pwa-maskable-512.png': await renderIcon({
      size: 512,
      paddingRatio: 0.16,
      background: bgRgb,
    }),
  };

  const icoFrames = [];
  for (const size of [16, 32, 48]) {
    const buffer = await renderIcon({
      size,
      paddingRatio: 0.04,
      background: transparent,
    });
    icoFrames.push({ size, buffer });
  }
  outputs['favicon.ico'] = encodeMultiSizeIco(icoFrames);

  if (isSvg) {
    outputs['favicon.svg'] = logoBuffer;
  } else {
    const png128 = await renderIcon({
      size: 128,
      paddingRatio: 0.04,
      background: transparent,
    });
    outputs['favicon.svg'] = Buffer.from(wrapPngInSvg(png128, 128), 'utf8');
  }

  for (const [filename, content] of Object.entries(outputs)) {
    fs.writeFileSync(path.join(targetDir, filename), content);
  }

  return {
    tenantId: validId,
    sourceLogo: `${sourceLogo.dir}/${sourceLogo.filename}`,
    sourceIsSvg: isSvg,
    svgDensity: isSvg ? computeSvgDensity(logoBuffer, 512) : null,
    backgroundColor: brand.backgroundColor,
    files: Object.keys(outputs),
  };
}

export function buildStarterLogoSvg(brand) {
  const mono = String(brand.monogram || 'TM').trim().slice(0, 3).toUpperCase();
  const safeMono = mono.replace(/[<>&"']/g, '');
  const gradFrom = brand.gradientFrom || '#0f172a';
  const gradTo = brand.gradientTo || '#312e81';
  const accent = brand.accentColor || '#38bdf8';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${gradFrom}"/>
      <stop offset="100%" stop-color="${gradTo}"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="116" fill="url(#bg)"/>
  <rect x="10" y="10" width="492" height="492" rx="106" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2"/>
  <text x="256" y="294" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="180" font-weight="700" letter-spacing="-6">${safeMono}</text>
  <rect x="196" y="348" width="120" height="16" rx="8" fill="${accent}"/>
</svg>
`;
}

export function parseCliArgs(argv) {
  const flags = {};
  const positional = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (arg.startsWith('--')) {
      const eqIdx = arg.indexOf('=');
      if (eqIdx > 0) {
        const key = arg.slice(2, eqIdx);
        flags[key] = arg.slice(eqIdx + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('--')) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(arg);
    }
  }

  return { flags, positional };
}
