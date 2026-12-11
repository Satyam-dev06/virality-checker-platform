/**
 * Ensures Prisma Client artifacts exist and match `backend/prisma/schema.prisma`
 * before running backend typecheck, build, or test commands.
 *
 * Why this exists:
 * - On clean `npm ci` installs (especially under npm 11 install-script rules),
 *   Prisma Client is absent and MUST be generated via `npm run prisma:generate`.
 * - On Windows, when the local dev backend (`tsx watch`) is actively running,
 *   Node memory-maps `query_engine-windows.dll.node`. Invoking `prisma generate`
 *   when the schema and client version have NOT changed fails with `EPERM` on
 *   DLL rename. Checking exact artifact completeness, Prisma version parity,
 *   and normalized schema parity avoids unnecessary DLL replacement without
 *   weakening schema-change detection or clean-install generation.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROOT_DIR = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const BACKEND_PKG_PATH = path.join(BACKEND_DIR, 'package.json');
const SOURCE_SCHEMA_PATH = path.join(BACKEND_DIR, 'prisma', 'schema.prisma');

/** Normalize Prisma formatting differences outside string literals without ignoring schema tokens. */
function normalizePrismaSchema(raw) {
  return raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      let out = '';
      let inString = false;
      let prevSpace = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"' && line[i - 1] !== '\\') {
          inString = !inString;
          out += ch;
          prevSpace = false;
          continue;
        }
        if (!inString && (ch === ' ' || ch === '\t')) {
          if (!prevSpace) {
            out += ' ';
            prevSpace = true;
          }
          continue;
        }
        out += ch;
        prevSpace = false;
      }
      return out.trim();
    })
    .filter((line) => line.length > 0)
    .join('\n');
}

function isGeneratedClientCurrent() {
  if (!fs.existsSync(SOURCE_SCHEMA_PATH) || !fs.existsSync(BACKEND_PKG_PATH)) {
    return { current: false, reason: 'missing source schema or backend manifest' };
  }

  let clientPkgPath;
  let generatedPkgPath;
  try {
    const backendRequire = createRequire(BACKEND_PKG_PATH);
    clientPkgPath = backendRequire.resolve('@prisma/client/package.json');
    const clientRequire = createRequire(clientPkgPath);
    generatedPkgPath = clientRequire.resolve('.prisma/client/package.json');
  } catch {
    return { current: false, reason: 'generated Prisma Client not resolved' };
  }

  const generatedDir = path.dirname(generatedPkgPath);
  const requiredFiles = ['index.js', 'index.d.ts', 'default.js', 'schema.prisma', 'package.json'];
  if (process.platform === 'win32') {
    requiredFiles.push('query_engine-windows.dll.node');
  }

  for (const rel of requiredFiles) {
    const target = path.join(generatedDir, rel);
    if (!fs.existsSync(target) || fs.statSync(target).size === 0) {
      return { current: false, reason: `missing or empty ${rel}` };
    }
  }

  const clientPkg = JSON.parse(fs.readFileSync(clientPkgPath, 'utf8'));
  const generatedPkg = JSON.parse(fs.readFileSync(generatedPkgPath, 'utf8'));
  const indexJs = fs.readFileSync(path.join(generatedDir, 'index.js'), 'utf8');
  const versionMatch = indexJs.match(/"clientVersion":\s*"([^"]+)"/);
  if (!versionMatch || versionMatch[1] !== clientPkg.version) {
    return {
      current: false,
      reason: `client version mismatch (${versionMatch ? versionMatch[1] : 'unknown'} vs ${clientPkg.version})`,
    };
  }

  const generatedSchemaBytes = fs.readFileSync(path.join(generatedDir, 'schema.prisma'));
  const generatedSha256 = crypto.createHash('sha256').update(generatedSchemaBytes).digest('hex');
  if (generatedPkg.name !== `prisma-client-${generatedSha256}`) {
    return { current: false, reason: 'generated schema hash mismatch in .prisma/client' };
  }

  const sourceNormalized = normalizePrismaSchema(fs.readFileSync(SOURCE_SCHEMA_PATH, 'utf8'));
  const generatedNormalized = normalizePrismaSchema(generatedSchemaBytes.toString('utf8'));
  if (sourceNormalized !== generatedNormalized) {
    return { current: false, reason: 'backend/prisma/schema.prisma changed since last generate' };
  }

  return { current: true, version: clientPkg.version };
}

function main() {
  const status = isGeneratedClientCurrent();
  if (status.current) {
    console.info(
      `[prisma:ensure] Prisma Client v${status.version} is already up-to-date for backend/prisma/schema.prisma; skipping regeneration.`
    );
    return;
  }

  console.info(`[prisma:ensure] Generating Prisma Client (${status.reason})...`);
  if (process.platform === 'win32') {
    execFileSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'npm.cmd run prisma:generate'], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });
  } else {
    execFileSync('npm', ['run', 'prisma:generate'], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });
  }
}

main();
