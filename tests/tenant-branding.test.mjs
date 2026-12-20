import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import {
  PublicBrandingResponseSchema,
  TenantBrandAssetsSchema,
  TenantBrandMetaSchema,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import {
  DEFAULT_BRAND_META,
  GENERATED_ASSET_FILES,
  LOGO_CANDIDATES,
  TENANT_BRAND_ASSET_KEYS,
  resolvePublicTenantBranding,
  resolveRequestedTenantCode,
  sanitizeTenantCode,
  stripTenantSuffix,
} from '../lib/branding/tenant-core.ts';
import {
  computeSvgDensity,
  encodeMultiSizeIco,
  getEnvLayerFiles,
  loadLayeredEnv,
  wrapPngInSvg,
} from '../scripts/lib/tenant-cli-utils.mjs';

function makeTempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-site-tenant-test-'));
  fs.mkdirSync(path.join(dir, 'public', 'tenants', 'default'), {
    recursive: true,
  });
  return dir;
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function touchFile(filePath, content = 'x') {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

test('sanitizeTenantCode enforces regex /^[a-z0-9]+(?:-[a-z0-9]+)*$/ (max 48) and blocks path traversal', () => {
  assert.equal(sanitizeTenantCode('default'), 'default');
  assert.equal(sanitizeTenantCode('sentuan'), 'sentuan');
  assert.equal(sanitizeTenantCode('sentuan-web'), 'sentuan-web');
  assert.equal(sanitizeTenantCode('a'.repeat(48)), 'a'.repeat(48));

  const badInputs = [
    '',
    '   ',
    null,
    undefined,
    '../default',
    '../../etc/passwd',
    'default/sub',
    'default\\sub',
    'a..b',
    'default\0x',
    'UpperCase',
    'under_score',
    '-leading',
    'trailing-',
    'double--hyphen',
    'with space',
    'a'.repeat(49),
  ];
  for (const input of badInputs) {
    assert.equal(
      sanitizeTenantCode(input),
      null,
      `Expected invalid tenant code: ${JSON.stringify(input)}`
    );
  }
});

test('resolveRequestedTenantCode follows TM_TENANT_CODE -> TENANT_ID -> default', () => {
  assert.equal(resolveRequestedTenantCode(undefined, {}), 'default');
  assert.equal(
    resolveRequestedTenantCode(undefined, { TENANT_ID: 'acme' }),
    'acme'
  );
  assert.equal(
    resolveRequestedTenantCode(undefined, {
      TM_TENANT_CODE: 'brand-a',
      TENANT_ID: 'brand-b',
    }),
    'brand-a'
  );
  assert.equal(
    resolveRequestedTenantCode('../evil', { TENANT_ID: 'acme' }),
    'default'
  );
  assert.equal(
    resolveRequestedTenantCode(undefined, { TM_TENANT_CODE: '../evil' }),
    'default'
  );
});

test('logo priority follows logo.svg -> logo.png -> logo.webp -> logo.jpg -> logo.jpeg with per-file default fallback', () => {
  assert.deepEqual(
    [...LOGO_CANDIDATES],
    ['logo.svg', 'logo.png', 'logo.webp', 'logo.jpg', 'logo.jpeg']
  );

  const tmp = makeTempWorkspace();
  try {
    const defaultDir = path.join(tmp, 'public', 'tenants', 'default');
    const tenantDir = path.join(tmp, 'public', 'tenants', 'studio');
    touchFile(path.join(defaultDir, 'logo.svg'), '<svg/>');
    touchFile(path.join(defaultDir, 'pwa-192.png'), 'png');
    touchFile(path.join(defaultDir, 'pwa-384.png'), 'png');
    touchFile(path.join(defaultDir, 'pwa-512.png'), 'png');
    touchFile(path.join(defaultDir, 'pwa-maskable-192.png'), 'png');
    touchFile(path.join(defaultDir, 'pwa-maskable-512.png'), 'png');
    touchFile(path.join(defaultDir, 'apple-touch-icon.png'), 'png');
    touchFile(path.join(defaultDir, 'favicon.ico'), 'ico');
    touchFile(path.join(defaultDir, 'favicon.svg'), '<svg/>');

    touchFile(path.join(tenantDir, 'logo.jpeg'), 'jpeg');
    let res = resolvePublicTenantBranding('studio', { cwd: tmp, env: {} });
    assert.equal(res.assets.logo, '/tenants/studio/logo.jpeg');
    assert.equal(res.assets.pwa192, '/tenants/default/pwa-192.png');

    touchFile(path.join(tenantDir, 'logo.jpg'), 'jpg');
    res = resolvePublicTenantBranding('studio', { cwd: tmp, env: {} });
    assert.equal(res.assets.logo, '/tenants/studio/logo.jpg');

    touchFile(path.join(tenantDir, 'logo.webp'), 'webp');
    res = resolvePublicTenantBranding('studio', { cwd: tmp, env: {} });
    assert.equal(res.assets.logo, '/tenants/studio/logo.webp');

    touchFile(path.join(tenantDir, 'logo.png'), 'png');
    res = resolvePublicTenantBranding('studio', { cwd: tmp, env: {} });
    assert.equal(res.assets.logo, '/tenants/studio/logo.png');

    touchFile(path.join(tenantDir, 'logo.svg'), '<svg/>');
    touchFile(path.join(tenantDir, 'pwa-512.png'), 'png');
    res = resolvePublicTenantBranding('studio', { cwd: tmp, env: {} });
    assert.equal(res.assets.logo, '/tenants/studio/logo.svg');
    assert.equal(res.assets.pwa512, '/tenants/studio/pwa-512.png');
    assert.equal(res.assets.pwa192, '/tenants/default/pwa-192.png');
    assert.equal(res.favicons.svg, '/tenants/default/favicon.svg');
    assert.equal(res.favicons.ico, '/tenants/default/favicon.ico');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('suffix stripping resolves -(admin|cms|website|web)$ to base tenant directory', () => {
  assert.equal(stripTenantSuffix('sentuan-web'), 'sentuan');
  assert.equal(stripTenantSuffix('sentuan-website'), 'sentuan');
  assert.equal(stripTenantSuffix('sentuan-cms'), 'sentuan');
  assert.equal(stripTenantSuffix('sentuan-admin'), 'sentuan');
  assert.equal(stripTenantSuffix('sentuan'), null);
  assert.equal(stripTenantSuffix('sentuan-store'), null);

  const tmp = makeTempWorkspace();
  try {
    writeJson(path.join(tmp, 'public', 'tenants', 'sentuan', 'brand.json'), {
      name: 'Sen Tuấn',
      shortName: 'Sen Tuấn',
    });

    for (const alias of [
      'sentuan-web',
      'sentuan-website',
      'sentuan-cms',
      'sentuan-admin',
    ]) {
      const res = resolvePublicTenantBranding(alias, { cwd: tmp, env: {} });
      assert.equal(res.tenantCode, alias);
      assert.equal(res.tenantDir, 'sentuan');
      assert.equal(res.strippedCode, 'sentuan');
      assert.equal(res.brand.name, 'Sen Tuấn');
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('brand merge order and all 11 env overrides work accurately', () => {
  const tmp = makeTempWorkspace();
  try {
    writeJson(path.join(tmp, 'public', 'tenants', 'default', 'brand.json'), {
      name: 'Default Brand',
      tagline: 'Default Tagline',
      primaryColor: '#111111',
    });
    writeJson(path.join(tmp, 'public', 'tenants', 'acme', 'brand.json'), {
      name: 'Acme Brand',
      shortName: 'Acme',
      accentColor: '#222222',
    });

    const env = {
      TM_BRAND_NAME: 'Env Brand Name',
      TM_BRAND_SHORT_NAME: 'EnvShort',
      TM_BRAND_TAGLINE: 'Env Tagline',
      TM_BRAND_DESCRIPTION: 'Env Desc',
      TM_PRIMARY_COLOR: '#aaaaaa',
      TM_ACCENT_COLOR: '#bbbbbb',
      TM_BG_COLOR: '#cccccc',
      TM_THEME_COLOR: '#dddddd',
      TM_GRADIENT_FROM: '#eeeeee',
      TM_GRADIENT_TO: '#ffffff',
      TM_BRAND_MONOGRAM: 'EV',
    };

    const noEnv = resolvePublicTenantBranding('acme', { cwd: tmp, env: {} });
    assert.equal(noEnv.brand.name, 'Acme Brand');
    assert.equal(noEnv.brand.shortName, 'Acme');
    assert.equal(noEnv.brand.tagline, 'Default Tagline');
    assert.equal(noEnv.brand.primaryColor, '#111111');
    assert.equal(noEnv.brand.accentColor, '#222222');
    assert.equal(noEnv.brand.monogram, DEFAULT_BRAND_META.monogram);

    const withEnv = resolvePublicTenantBranding('acme', { cwd: tmp, env });
    assert.equal(withEnv.brand.name, 'Env Brand Name');
    assert.equal(withEnv.brand.shortName, 'EnvShort');
    assert.equal(withEnv.brand.tagline, 'Env Tagline');
    assert.equal(withEnv.brand.description, 'Env Desc');
    assert.equal(withEnv.brand.primaryColor, '#aaaaaa');
    assert.equal(withEnv.brand.accentColor, '#bbbbbb');
    assert.equal(withEnv.brand.backgroundColor, '#cccccc');
    assert.equal(withEnv.brand.themeColor, '#dddddd');
    assert.equal(withEnv.brand.gradientFrom, '#eeeeee');
    assert.equal(withEnv.brand.gradientTo, '#ffffff');
    assert.equal(withEnv.brand.monogram, 'EV');
    assert.deepEqual(Object.keys(withEnv.brand).sort(), Object.keys(DEFAULT_BRAND_META).sort());
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('CLI env layering loads .env -> .env.local -> .env.<stripped> -> .env.<tenant-id> and shell always wins', () => {
  const tmp = makeTempWorkspace();
  try {
    const names = getEnvLayerFiles(tmp, 'sentuan-web').map((f) => f.name);
    assert.deepEqual(names, [
      '.env',
      '.env.local',
      '.env.sentuan',
      '.env.sentuan-web',
    ]);

    touchFile(
      path.join(tmp, '.env'),
      'A=from_env\nB=from_env\nC=from_env\nD=from_env\nSHELL_KEY=from_env\n'
    );
    touchFile(
      path.join(tmp, '.env.local'),
      'B=from_local\nC=from_local\nD=from_local\n'
    );
    touchFile(
      path.join(tmp, '.env.sentuan'),
      'C=from_stripped\nD=from_stripped\n'
    );
    touchFile(
      path.join(tmp, '.env.sentuan-web'),
      'D="from_tenant"\nQUOTED_HASH="ok #value"\n'
    );

    const loaded = loadLayeredEnv({
      cwd: tmp,
      tenantCode: 'sentuan-web',
      baseEnv: { SHELL_KEY: 'from_shell' },
    });

    assert.equal(loaded.strippedCode, 'sentuan');
    assert.deepEqual(loaded.loadedFiles, [
      '.env',
      '.env.local',
      '.env.sentuan',
      '.env.sentuan-web',
    ]);
    assert.equal(loaded.env.A, 'from_env');
    assert.equal(loaded.env.B, 'from_local');
    assert.equal(loaded.env.C, 'from_stripped');
    assert.equal(loaded.env.D, 'from_tenant');
    assert.equal(loaded.env.QUOTED_HASH, 'ok #value');
    assert.equal(loaded.env.SHELL_KEY, 'from_shell');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('assets strictly keep 7 keys matching TenantBrandAssets contract and exclude favicons', () => {
  const resolved = resolvePublicTenantBranding('default');
  assert.deepEqual(
    Object.keys(resolved.assets).sort(),
    [...TENANT_BRAND_ASSET_KEYS].sort()
  );
  assert.equal(Object.keys(resolved.assets).length, 7);
  assert.equal('faviconSvg' in resolved.assets, false);
  assert.equal('faviconIco' in resolved.assets, false);
  assert.ok(resolved.favicons.svg.endsWith('/favicon.svg'));
  assert.ok(resolved.favicons.ico.endsWith('/favicon.ico'));

  const parsedAssets = TenantBrandAssetsSchema.parse(resolved.assets);
  assert.equal(Object.keys(parsedAssets).length, 7);
  TenantBrandMetaSchema.parse(resolved.brand);
  PublicBrandingResponseSchema.parse({
    version: 'v1',
    tenantCode: resolved.tenantCode,
    brand: resolved.brand,
    assets: resolved.assets,
  });
});

test('SVG density calculation, raster favicon SVG wrapper, and multi-size ICO encoder behave properly', () => {
  assert.ok(computeSvgDensity('<svg viewBox="0 0 32 32"></svg>', 512) >= 1200);
  assert.ok(computeSvgDensity('<svg viewBox="0 0 512 512"></svg>', 512) >= 144);
  assert.ok(computeSvgDensity('<svg width="64" height="64"></svg>', 512) >= 576);

  const svgWrap = wrapPngInSvg(Buffer.from('abc'), 128);
  assert.ok(svgWrap.includes('viewBox="0 0 128 128"'));
  assert.ok(svgWrap.includes('data:image/png;base64,'));

  const ico = encodeMultiSizeIco([
    { size: 16, buffer: Buffer.from([1, 2, 3]) },
    { size: 32, buffer: Buffer.from([4, 5, 6, 7]) },
    { size: 48, buffer: Buffer.from([8, 9]) },
  ]);
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 3);
  assert.equal(ico.readUInt8(6), 16);
  assert.equal(ico.readUInt8(6 + 16), 32);
  assert.equal(ico.readUInt8(6 + 32), 48);
});

test('public/tenants/default has complete 11-key brand.json, logo.svg, all 8 assets with exact dimensions, and package.json CLI scripts', async () => {
  const cwd = process.cwd();
  const defaultDir = path.join(cwd, 'public', 'tenants', 'default');

  const brandRaw = JSON.parse(
    fs.readFileSync(path.join(defaultDir, 'brand.json'), 'utf8')
  );
  assert.deepEqual(
    Object.keys(brandRaw).sort(),
    Object.keys(DEFAULT_BRAND_META).sort()
  );
  assert.ok(brandRaw.shortName.length <= 12);
  assert.ok(fs.existsSync(path.join(defaultDir, 'logo.svg')));

  for (const file of GENERATED_ASSET_FILES) {
    assert.ok(
      fs.existsSync(path.join(defaultDir, file)),
      `Missing default tenant asset: ${file}`
    );
  }

  const expectedPngSizes = {
    'apple-touch-icon.png': 180,
    'pwa-192.png': 192,
    'pwa-384.png': 384,
    'pwa-512.png': 512,
    'pwa-maskable-192.png': 192,
    'pwa-maskable-512.png': 512,
  };
  for (const [filename, expected] of Object.entries(expectedPngSizes)) {
    const meta = await sharp(path.join(defaultDir, filename)).metadata();
    assert.equal(meta.width, expected, `${filename} width`);
    assert.equal(meta.height, expected, `${filename} height`);
  }

  const icoBuf = fs.readFileSync(path.join(defaultDir, 'favicon.ico'));
  assert.equal(icoBuf.readUInt16LE(2), 1);
  assert.equal(icoBuf.readUInt16LE(4), 3);

  const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
  for (const scriptName of [
    'tenant:list',
    'tenant:new',
    'tenant:assets',
    'tenant:assets:all',
    'tenant:prepare',
    'dev:tenant',
    'build:tenant',
    'build:tenants:all',
    'start:tenant',
  ]) {
    assert.ok(
      typeof pkg.scripts?.[scriptName] === 'string' &&
        pkg.scripts[scriptName].length > 0,
      `Missing script: ${scriptName}`
    );
  }
});
