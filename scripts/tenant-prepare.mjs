import fs from 'node:fs';
import path from 'node:path';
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

const { flags, positional } = parseCliArgs(process.argv.slice(2));
const cwd = process.cwd();
const tenantsRoot = getTenantsRoot(cwd);

const rawTenant =
  typeof flags.tenant === 'string' ? flags.tenant : positional[0];
const requestedCode = resolveRequestedTenantCode(rawTenant, process.env);
const { tenantCode, tenantDir, strippedCode, dirPath } = resolveTenantDir(
  tenantsRoot,
  requestedCode
);

const { env, loadedFiles } = loadLayeredEnv({ cwd, tenantCode });
const missingAssets = GENERATED_ASSET_FILES.filter(
  (file) => !fs.existsSync(path.join(dirPath, file))
);

if (flags['regen-assets'] || missingAssets.length > 0) {
  const generated = await generateTenantAssets({ cwd, tenantId: tenantDir, env });
  console.log(
    `Generated ${generated.files.length} missing assets for tenant "${tenantDir}" from ${generated.sourceLogo}.`
  );
}

const defaultBrand = readBrandJson(path.join(tenantsRoot, 'default', 'brand.json'));
const tenantBrand =
  tenantDir !== 'default' ? readBrandJson(path.join(dirPath, 'brand.json')) : {};
const resolvedBrand = mergeBrandMeta(
  defaultBrand,
  tenantBrand,
  readBrandEnvOverrides(env)
);
const sourceLogo = findSourceLogo(tenantsRoot, tenantDir);

console.log(
  JSON.stringify(
    {
      tenantCode,
      tenantDir,
      strippedCode,
      envFilesLoaded: loadedFiles,
      sourceLogo: sourceLogo ? `/tenants/${sourceLogo.dir}/${sourceLogo.filename}` : null,
      brand: resolvedBrand,
    },
    null,
    2
  )
);
