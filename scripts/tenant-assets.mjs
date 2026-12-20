import {
  generateTenantAssets,
  getTenantsRoot,
  listTenantDirs,
  loadLayeredEnv,
  parseCliArgs,
  resolveRequestedTenantCode,
  resolveTenantDir,
} from './lib/tenant-cli-utils.mjs';

const { flags, positional } = parseCliArgs(process.argv.slice(2));
const cwd = process.cwd();
const tenantsRoot = getTenantsRoot(cwd);

const targets = flags.all
  ? listTenantDirs(tenantsRoot)
  : [
      (() => {
        const raw =
          typeof flags.tenant === 'string'
            ? flags.tenant
            : positional[0];
        const requested = resolveRequestedTenantCode(raw, process.env);
        return resolveTenantDir(tenantsRoot, requested).tenantDir;
      })(),
    ];

if (targets.length === 0) {
  console.error('No tenant directories found under public/tenants/.');
  process.exit(1);
}

let failures = 0;
for (const tenantId of targets) {
  try {
    const { env } = loadLayeredEnv({ cwd, tenantCode: tenantId });
    const result = await generateTenantAssets({ cwd, tenantId, env });
    const densityNote = result.svgDensity ? ` (SVG density ${result.svgDensity})` : '';
    console.log(
      `✓ [${result.tenantId}] generated ${result.files.length} assets from ${result.sourceLogo}${densityNote}`
    );
  } catch (error) {
    failures++;
    console.error(
      `✗ [${tenantId}] ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

if (failures > 0) {
  process.exit(1);
}
