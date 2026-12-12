import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const errors = [];

const m = /^15\.5\.(\d+)$/.exec(deps.next ?? '');
if (!m) errors.push(`next debe ser 15.5.x EXACTO (sin ^ ni ~). Actual: ${deps.next}`);
else if (Number(m[1]) < 15) errors.push(`next debe ser >= 15.5.15. Actual: ${deps.next}`);

const mustBeExact = [
  'aws-amplify', '@aws-amplify/adapter-nextjs', '@aws-amplify/backend',
  '@aws-amplify/backend-cli', 'aws-cdk-lib', 'constructs', 'typescript',
];
for (const name of mustBeExact) {
  if (deps[name] && !/^\d+\.\d+\.\d+$/.test(deps[name])) {
    errors.push(`${name} debe fijarse con versión exacta. Actual: ${deps[name]}`);
  }
}
if (deps.typescript && !/^5\./.test(deps.typescript)) {
  errors.push(`typescript debe permanecer en 5.x hasta validar compatibilidad. Actual: ${deps.typescript}`);
}

// RT-01: ninguna dependencia de la lista puede tener ^ ni ~
const noRanges = [...mustBeExact, 'next', 'react', 'react-dom'];
for (const name of noRanges) {
  if (deps[name] && /^(\^|~)/.test(deps[name])) {
    errors.push(`${name} debe ser versión exacta, sin rango. Actual: ${deps[name]}`);
  }
}

if (errors.length) { console.error('✖ check:pins\n' + errors.join('\n')); process.exit(1); }
console.log('✔ check:pins');
