import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ALLOWED = new Set([
  'NEXT_PUBLIC_APP_URL', 'NEXT_PUBLIC_REGION', 'NEXT_PUBLIC_USER_POOL_ID',
  'NEXT_PUBLIC_USER_POOL_CLIENT_ID', 'NEXT_PUBLIC_APPSYNC_URL', 'NEXT_PUBLIC_S3_BUCKET_NAME',
]);
const SECRET_NAME = /(SECRET|PRIVATE|PASSWORD|TOKEN|ACCESS_?KEY|API_?KEY|CREDENTIAL)/i;
const AWS_KEY = /\b(AKIA|ASIA)[0-9A-Z]{16}\b|-----BEGIN (RSA |EC )?PRIVATE KEY-----/;
const SKIP = new Set(['node_modules', '.next', '.git', '.amplify', 'cdk.out']);
const errors = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry) || entry.startsWith('amplify_outputs')) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) { walk(path); continue; }
    if (!/\.(ts|tsx|js|mjs|json|ya?ml|env.*|md)$|^\.env/.test(entry)) continue;
    const text = readFileSync(path, 'utf8');
    if (AWS_KEY.test(text)) errors.push(`${path}: posible credencial AWS o clave privada`);
    // los documentos de especificación pueden mencionar nombres a modo de ejemplo
    if (/^docs[/\\]/.test(path)) continue;
    for (const name of text.match(/NEXT_PUBLIC_[A-Z0-9_]+/g) ?? []) {
      if (SECRET_NAME.test(name)) errors.push(`${path}: ${name} parece un secreto`);
      else if (!ALLOWED.has(name)) errors.push(`${path}: ${name} no está autorizada (agregar con ADR)`);
    }
  }
}
walk('.');

if (errors.length) { console.error('✖ check:env\n' + [...new Set(errors)].join('\n')); process.exit(1); }
console.log('✔ check:env');
