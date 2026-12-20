import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  GENERATED_ASSET_FILES,
  findSourceLogo,
  generateTenantAssets,
  getTenantsRoot,
  loadLayeredEnv,
  mergeBrandMeta,
  parseCliArgs,
  readBrandEnvOverrides,
  readBrandJson,
  resolveRequestedTenantCode,
  resolveTenantDir,
} from './lib/tenant-cli-utils.mjs';

const [, , modeArg, ...restArgs] = process.argv;
const mode = modeArg === 'dev' || modeArg === 'build' || modeArg === 'start' ? modeArg : null;

if (!mode) {
  console.error('Usage: node scripts/tenant-run.mjs <dev|build|start> [--tenant <id>] [--isolated] [--dist-dir <dir>]');
  process.exit(1);
}

const { flags, positional } = parseCliArgs(restArgs);
const cwd = process.cwd();
const tenantsRoot = getTenantsRoot(cwd);

const rawTenant =
  typeof flags.tenant === 'string' ? flags.tenant : positional[0];
const requestedCode = resolveRequestedTenantCode(rawTenant, process.env);
const { tenantCode, tenantDir, strippedCode, dirPath } = resolveTenantDir(
  tenantsRoot,
  requestedCode
);

const { env: layeredEnv, loadedFiles } = loadLayeredEnv({
  cwd,
  tenantCode,
  baseEnv: process.env,
});

const childEnv = {
  ...layeredEnv,
  TM_TENANT_CODE: tenantCode,
};

if (mode === 'build' || mode === 'start') {
  childEnv.NODE_ENV = 'production';
}

const isolated = Boolean(flags.isolated);
const customDistDir =
  typeof flags['dist-dir'] === 'string' && flags['dist-dir'].trim()
    ? flags['dist-dir'].trim()
    : null;

let distDir = '.next';
if (customDistDir) {
  const normalized = customDistDir.replace(/\\/g, '/').replace(/\/+$/, '');
  if (
    path.isAbsolute(normalized) ||
    normalized.includes('..') ||
    !/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(normalized)
  ) {
    console.error(`Invalid --dist-dir value: "${customDistDir}"`);
    process.exit(1);
  }
  distDir = normalized;
  childEnv.TM_NEXT_DIST_DIR = distDir;
} else if (isolated) {
  distDir = `.next-tenants/${tenantDir}`;
  childEnv.TM_NEXT_DIST_DIR = distDir;
} else if (childEnv.TM_NEXT_DIST_DIR?.trim()) {
  distDir = childEnv.TM_NEXT_DIST_DIR.trim();
}

if (mode === 'dev' || mode === 'build') {
  const missingAssets = GENERATED_ASSET_FILES.filter(
    (file) => !fs.existsSync(path.join(dirPath, file))
  );
  if (missingAssets.length > 0) {
    console.log(
      `[tenant:${mode}] Missing ${missingAssets.length} asset(s) for "${tenantDir}", generating...`
    );
    await generateTenantAssets({ cwd, tenantId: tenantDir, env: childEnv });
  }
}

const nextBin = path.join(cwd, 'node_modules', '.bin', process.platform === 'win32' ? 'next.cmd' : 'next');
const nextArgs = [mode];
const port =
  typeof flags.port === 'string'
    ? flags.port
    : typeof flags.p === 'string'
      ? flags.p
      : null;
if (port && (mode === 'dev' || mode === 'start')) {
  nextArgs.push('-p', port);
}

console.log(
  `[tenant:${mode}] tenantCode=${tenantCode} tenantDir=${tenantDir} distDir=${distDir} envFiles=[${loadedFiles.join(', ')}]`
);

const tsconfigPath = path.join(cwd, 'tsconfig.json');
const tsconfigSnapshot =
  mode === 'build' && isolated && fs.existsSync(tsconfigPath)
    ? fs.readFileSync(tsconfigPath, 'utf8')
    : null;

const startedAt = Date.now();
const result = spawnSync(nextBin, nextArgs, {
  cwd,
  env: childEnv,
  stdio: 'inherit',
});
const durationMs = Date.now() - startedAt;

if (tsconfigSnapshot !== null) {
  try {
    fs.writeFileSync(tsconfigPath, tsconfigSnapshot, 'utf8');
  } catch {
    // Ignore restore failure in read-only environments
  }
}

if (mode === 'build') {
  const defaultBrand = readBrandJson(path.join(tenantsRoot, 'default', 'brand.json'));
  const tenantBrand =
    tenantDir !== 'default' ? readBrandJson(path.join(dirPath, 'brand.json')) : {};
  const brand = mergeBrandMeta(
    defaultBrand,
    tenantBrand,
    readBrandEnvOverrides(childEnv)
  );
  const logo = findSourceLogo(tenantsRoot, tenantDir);
  const resolveAsset = (filename, fallback) =>
    fs.existsSync(path.join(dirPath, filename))
      ? `/tenants/${tenantDir}/${filename}`
      : fallback;

  const metadata = {
    tenantCode,
    tenantDir,
    strippedCode,
    distDir,
    isolated: isolated || distDir.startsWith('.next-tenants/'),
    envFilesLoaded: loadedFiles,
    status: result.status === 0 ? 'succeeded' : 'failed',
    exitCode: result.status ?? 1,
    durationMs,
    builtAt: new Date().toISOString(),
    brand,
    assets: {
      logo: logo ? `/tenants/${logo.dir}/${logo.filename}` : '/icon.svg',
      appleTouchIcon: resolveAsset(
        'apple-touch-icon.png',
        '/tenants/default/apple-touch-icon.png'
      ),
      pwa192: resolveAsset('pwa-192.png', '/tenants/default/pwa-192.png'),
      pwa384: resolveAsset('pwa-384.png', '/tenants/default/pwa-384.png'),
      pwa512: resolveAsset('pwa-512.png', '/tenants/default/pwa-512.png'),
      pwaMaskable192: resolveAsset(
        'pwa-maskable-192.png',
        '/tenants/default/pwa-maskable-192.png'
      ),
      pwaMaskable512: resolveAsset(
        'pwa-maskable-512.png',
        '/tenants/default/pwa-maskable-512.png'
      ),
    },
  };

  const outDir = path.join(cwd, distDir);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, 'tenant-build.json'),
    `${JSON.stringify(metadata, null, 2)}\n`,
    'utf8'
  );
}

process.exit(result.status ?? 1);
