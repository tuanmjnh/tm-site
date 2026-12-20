import fs from 'node:fs';
import path from 'node:path';
import {
  GENERATED_ASSET_FILES,
  findSourceLogo,
  getTenantsRoot,
  listTenantDirs,
  readBrandJson,
} from './lib/tenant-cli-utils.mjs';

const cwd = process.cwd();
const tenantsRoot = getTenantsRoot(cwd);
const tenants = listTenantDirs(tenantsRoot);

if (tenants.length === 0) {
  console.log('No tenants found under public/tenants/.');
  process.exit(0);
}

console.log(`Found ${tenants.length} tenant(s) in public/tenants/:\n`);

for (const id of tenants) {
  const dirPath = path.join(tenantsRoot, id);
  const brand = readBrandJson(path.join(dirPath, 'brand.json'));
  const logo = findSourceLogo(tenantsRoot, id);
  const logoLabel = logo
    ? logo.dir === id
      ? logo.filename
      : `${logo.filename} (fallback from ${logo.dir})`
    : 'MISSING';
  const presentAssets = GENERATED_ASSET_FILES.filter((file) =>
    fs.existsSync(path.join(dirPath, file))
  );
  const missingAssets = GENERATED_ASSET_FILES.filter(
    (file) => !fs.existsSync(path.join(dirPath, file))
  );

  console.log(`• ${id}`);
  console.log(`  brand:   ${brand.name ?? '(default)'} [${brand.shortName ?? '-'}] (${brand.monogram ?? '-'})`);
  console.log(`  colors:  primary=${brand.primaryColor ?? '-'} accent=${brand.accentColor ?? '-'} bg=${brand.backgroundColor ?? '-'}`);
  console.log(`  logo:    ${logoLabel}`);
  console.log(
    `  assets:  ${presentAssets.length}/${GENERATED_ASSET_FILES.length}${
      missingAssets.length > 0 ? ` (missing: ${missingAssets.join(', ')})` : ' ✓'
    }`
  );
  console.log('');
}
