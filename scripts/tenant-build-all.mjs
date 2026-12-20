import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  getTenantsRoot,
  listTenantDirs,
  parseCliArgs,
  sanitizeTenantCode,
} from './lib/tenant-cli-utils.mjs';

const { flags } = parseCliArgs(process.argv.slice(2));
const cwd = process.cwd();
const tenantsRoot = getTenantsRoot(cwd);
const allTenants = listTenantDirs(tenantsRoot);

let selected = allTenants;
if (typeof flags.only === 'string' && flags.only.trim()) {
  const wanted = flags.only
    .split(',')
    .map((item) => sanitizeTenantCode(item))
    .filter(Boolean);
  selected = wanted.filter((id) => allTenants.includes(id));
  const missing = wanted.filter((id) => !allTenants.includes(id));
  if (missing.length > 0) {
    console.warn(`Warning: unknown tenant(s) skipped: ${missing.join(', ')}`);
  }
}

const dryRun = Boolean(flags['dry-run']);
if (selected.length === 0) {
  console.error('No matching tenants to build.');
  process.exit(1);
}

const startedAt = new Date().toISOString();
const results = [];

for (const tenantId of selected) {
  const distDir = `.next-tenants/${tenantId}`;
  if (dryRun) {
    console.log(`[dry-run] Would build tenant "${tenantId}" -> ${distDir}/`);
    results.push({
      tenantId,
      distDir,
      status: 'dry-run',
      durationMs: 0,
      exitCode: 0,
    });
    continue;
  }

  console.log(`\n=== Building tenant "${tenantId}" (isolated -> ${distDir}/) ===`);
  const t0 = Date.now();
  const res = spawnSync(
    process.execPath,
    [path.join(cwd, 'scripts', 'tenant-run.mjs'), 'build', '--tenant', tenantId, '--isolated'],
    {
      cwd,
      env: {
        ...process.env,
        TM_TENANT_CODE: tenantId,
      },
      stdio: 'inherit',
    }
  );
  const durationMs = Date.now() - t0;
  results.push({
    tenantId,
    distDir,
    status: res.status === 0 ? 'succeeded' : 'failed',
    durationMs,
    exitCode: res.status ?? 1,
  });
}

const finishedAt = new Date().toISOString();
const summary = {
  startedAt,
  finishedAt,
  dryRun,
  total: results.length,
  succeeded: results.filter((r) => r.status === 'succeeded' || r.status === 'dry-run').length,
  failed: results.filter((r) => r.status === 'failed').length,
  results,
};

const summaryRoot = path.join(cwd, '.next-tenants');
fs.mkdirSync(summaryRoot, { recursive: true });
const summaryPath = path.join(summaryRoot, 'build-summary.json');
fs.writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');

console.log(`\nSummary written to .next-tenants/build-summary.json (${summary.succeeded}/${summary.total} ok).`);
if (summary.failed > 0) {
  process.exit(1);
}
