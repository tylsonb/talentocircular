// Semilla idempotente del catálogo (REQ-04.1): 6 categorías + skills.
// Uso:  node --experimental-strip-types scripts/seed-catalog.ts --outputs amplify_outputs.json
//       node --experimental-strip-types scripts/seed-catalog.ts --api-id <apiId>
// Tablas: <Model>-<apiId>-NONE. Requiere credenciales de operador (AWS_PROFILE).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const apiIdArg = args.includes('--api-id')
  ? args[args.indexOf('--api-id') + 1]
  : undefined;
const outputsArg = args.includes('--outputs')
  ? args[args.indexOf('--outputs') + 1]
  : 'amplify_outputs.json';

let apiId = apiIdArg;
if (!apiId) {
  const outputs = JSON.parse(readFileSync(join(process.cwd(), outputsArg), 'utf8'));
  const url: string = outputs.data.url;
  apiId = url.match(/https:\/\/([a-z0-9]+)\.appsync-api/)?.[1];
}
if (!apiId) {
  console.error('No se pudo derivar el apiId (usa --api-id o --outputs).');
  process.exit(1);
}

function aws(awsArgs: string[]): string {
  const profile = process.env.AWS_PROFILE ?? 'tbellodev';
  return execFileSync(
    'aws',
    ['--profile', profile, '--region', 'us-east-2', ...awsArgs, '--output', 'json'],
    { encoding: 'utf8', env: process.env },
  );
}

// En sandbox el sufijo de tabla NO es el apiId (es el hash del entorno);
// se descubre por nombre + tag deployment-type=sandbox. Con --api-id
// (staging/branch) el sufijo SÍ es el apiId.
function sandboxSuffix(): string {
  const names: string[] = JSON.parse(
    aws(['dynamodb', 'list-tables']),
  ).TableNames;
  for (const name of names.filter((t) => t.startsWith('Categories-'))) {
    const arn = JSON.parse(
      aws(['dynamodb', 'describe-table', '--table-name', name]),
    ).Table.TableArn;
    const tags: { Key: string; Value: string }[] = JSON.parse(
      aws(['dynamodb', 'list-tags-of-resource', '--resource-arn', arn]),
    ).Tags;
    if (
      tags.some(
        (t) =>
          t.Key === 'amplify:deployment-type' && t.Value === 'sandbox',
      )
    ) {
      return name.replace(/^Categories-/, '').replace(/-NONE$/, '');
    }
  }
  throw new Error('No se encontró tabla Categories-* de sandbox.');
}

const suffix = apiIdArg ? apiId : sandboxSuffix();
const tableName = (model: string): string => `${model}-${suffix}-NONE`;

const now = new Date().toISOString();
const S = (v: string) => ({ S: v });
const B = (v: boolean) => ({ BOOL: v });

interface CatSeed {
  slug: string;
  name: string;
  description: string;
  skills: string[];
}

const CATEGORIES: CatSeed[] = [
  {
    slug: 'diseno-y-creatividad',
    name: 'Diseño y creatividad',
    description: 'Identidad visual, ilustración y contenido creativo.',
    skills: ['Identidad visual', 'Diseño gráfico', 'Ilustración', 'Edición de video'],
  },
  {
    slug: 'tecnologia-y-soporte-ti',
    name: 'Tecnología y soporte TI',
    description: 'Desarrollo, soporte y redes.',
    skills: ['Soporte TI', 'Desarrollo web', 'Redes', 'Automatización'],
  },
  {
    slug: 'educacion-e-idiomas',
    name: 'Educación e idiomas',
    description: 'Clases, tutorías y aprendizaje.',
    skills: ['Inglés', 'Matemáticas', 'Música', 'Preparación PAES'],
  },
  {
    slug: 'marketing-y-negocios',
    name: 'Marketing y negocios',
    description: 'Crecimiento, ventas y administración.',
    skills: ['Redes sociales', 'Contabilidad básica', 'Fotografía de producto', 'Plan de negocios'],
  },
  {
    slug: 'oficios-y-reparaciones',
    name: 'Oficios y reparaciones',
    description: 'Trabajos manuales y mantención del hogar.',
    skills: ['Gasfitería', 'Electricidad', 'Carpintería', 'Pintura'],
  },
  {
    slug: 'bienestar-y-desarrollo-personal',
    name: 'Bienestar y desarrollo personal',
    description: 'Salud, hábitos y acompañamiento.',
    skills: ['Yoga', 'Coaching', 'Nutrición', 'Meditación'],
  },
];

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

let count = 0;
for (const cat of CATEGORIES) {
  const catId = `cat_${cat.slug}`;
  aws([
    'dynamodb',
    'put-item',
    '--table-name',
    tableName('Categories'),
    '--item',
    JSON.stringify({
      id: S(catId),
      name: S(cat.name),
      slug: S(cat.slug),
      description: S(cat.description),
      isActive: B(true),
      scope: S('ALL'),
      createdAt: S(now),
      updatedAt: S(now),
      __typename: S('Categories'),
    }),
  ]);
  count++;
  for (const skillName of cat.skills) {
    const skillSlug = slugify(skillName);
    aws([
      'dynamodb',
      'put-item',
      '--table-name',
      tableName('Skills'),
      '--item',
      JSON.stringify({
        id: S(`skill_${cat.slug}_${skillSlug}`),
        categoryId: S(catId),
        name: S(skillName),
        slug: S(skillSlug),
        isActive: B(true),
        createdAt: S(now),
        updatedAt: S(now),
        __typename: S('Skills'),
      }),
    ]);
    count++;
  }
}
console.log(`Catálogo sembrado en ${apiId}: ${CATEGORIES.length} categorías, ${count} items en total.`);
