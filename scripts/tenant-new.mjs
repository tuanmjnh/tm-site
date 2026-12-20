import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_BRAND_META,
  LOGO_CANDIDATES,
  TENANT_CODE_MAX_LENGTH,
  TENANT_CODE_REGEX,
  buildStarterLogoSvg,
  generateTenantAssets,
  getTenantsRoot,
  mergeBrandMeta,
  parseCliArgs,
  readBrandJson,
  sanitizeTenantCode,
} from './lib/tenant-cli-utils.mjs';

const { flags, positional } = parseCliArgs(process.argv.slice(2));
const rawId =
  typeof flags.tenant === 'string'
    ? flags.tenant
    : positional[0] ?? '';

const tenantId = sanitizeTenantCode(rawId);
if (!tenantId || tenantId === 'default') {
  console.error(
    `Usage: npm run tenant:new -- <tenant-id> [--name "..."] [--short-name "..."] [--tagline "..."] [--primary "#4f46e5"] [--accent "#38bdf8"] [--bg "#0b101d"] [--theme "#0b101d"] [--monogram "AB"] [--logo path/to/logo.svg] [--force]\n` +
      `Tenant id must match ${TENANT_CODE_REGEX} (max ${TENANT_CODE_MAX_LENGTH} chars) and cannot be "default".`
  );
  process.exit(1);
}

const cwd = process.cwd();
const tenantsRoot = getTenantsRoot(cwd);
const targetDir = path.join(tenantsRoot, tenantId);

if (fs.existsSync(targetDir) && !flags.force) {
  console.error(
    `Tenant "public/tenants/${tenantId}" already exists. Re-run with --force to overwrite.`
  );
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });

const defaultBrand = readBrandJson(path.join(tenantsRoot, 'default', 'brand.json'));
const inferredName =
  typeof flags.name === 'string' && flags.name.trim()
    ? flags.name.trim()
    : tenantId
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
const inferredShortName = (
  typeof flags['short-name'] === 'string' && flags['short-name'].trim()
    ? flags['short-name'].trim()
    : inferredName
).slice(0, 12);
const inferredMonogram = (
  typeof flags.monogram === 'string' && flags.monogram.trim()
    ? flags.monogram.trim()
    : tenantId
        .split('-')
        .map((part) => part.charAt(0))
        .join('')
        .slice(0, 2)
).toUpperCase();

const brandJson = mergeBrandMeta(DEFAULT_BRAND_META, defaultBrand, {
  name: inferredName,
  shortName: inferredShortName,
  tagline: typeof flags.tagline === 'string' ? flags.tagline : undefined,
  description: typeof flags.description === 'string' ? flags.description : undefined,
  primaryColor: typeof flags.primary === 'string' ? flags.primary : undefined,
  accentColor: typeof flags.accent === 'string' ? flags.accent : undefined,
  backgroundColor: typeof flags.bg === 'string' ? flags.bg : undefined,
  themeColor: typeof flags.theme === 'string' ? flags.theme : undefined,
  gradientFrom: typeof flags['gradient-from'] === 'string' ? flags['gradient-from'] : undefined,
  gradientTo: typeof flags['gradient-to'] === 'string' ? flags['gradient-to'] : undefined,
  monogram: inferredMonogram,
});

fs.writeFileSync(
  path.join(targetDir, 'brand.json'),
  `${JSON.stringify(brandJson, null, 2)}\n`,
  'utf8'
);

if (typeof flags.logo === 'string' && flags.logo.trim()) {
  const sourcePath = path.resolve(cwd, flags.logo.trim());
  if (!fs.existsSync(sourcePath)) {
    console.error(`Logo file not found: ${sourcePath}`);
    process.exit(1);
  }
  const ext = path.extname(sourcePath).toLowerCase();
  const destName = `logo${ext}`;
  if (!LOGO_CANDIDATES.includes(destName)) {
    console.error(
      `Unsupported logo extension "${ext}". Supported: ${LOGO_CANDIDATES.join(', ')}`
    );
    process.exit(1);
  }
  fs.copyFileSync(sourcePath, path.join(targetDir, destName));
} else {
  const starterLogoPath = path.join(targetDir, 'logo.svg');
  if (!fs.existsSync(starterLogoPath) || flags.force) {
    fs.writeFileSync(starterLogoPath, buildStarterLogoSvg(brandJson), 'utf8');
  }
}

const result = await generateTenantAssets({ cwd, tenantId });
console.log(
  `Created tenant "${tenantId}" at public/tenants/${tenantId}/ with ${result.files.length} generated assets (source: ${result.sourceLogo}).`
);
