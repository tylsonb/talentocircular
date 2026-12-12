// Semilla de demo: usuarios Cognito + filas Users + publicaciones realistas.
// Uso:  DEMO_PASSWORD='...' node --experimental-strip-types scripts/seed-demo.ts --outputs amplify_outputs.json --user-pool-id us-east-2_xxx
// Requiere credenciales de operador (AWS_PROFILE).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const arg = (name: string) =>
  args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined;
const apiIdArg = arg('api-id');
const outputsArg = arg('outputs') ?? 'amplify_outputs.json';
const poolId =
  arg('user-pool-id') ??
  (() => {
    try {
      return JSON.parse(readFileSync(join(process.cwd(), outputsArg), 'utf8'))
        .auth.user_pool_id as string;
    } catch {
      return undefined;
    }
  })();
const password = process.env.DEMO_PASSWORD;
if (!password) {
  console.error('Falta DEMO_PASSWORD en el entorno.');
  process.exit(1);
}
if (!poolId) {
  console.error('Falta --user-pool-id (o auth.user_pool_id en outputs).');
  process.exit(1);
}
const POOL: string = poolId;
const PASS: string = password;

let apiId = apiIdArg;
if (!apiId) {
  const outputs = JSON.parse(readFileSync(join(process.cwd(), outputsArg), 'utf8'));
  apiId = (outputs.data.url as string).match(/https:\/\/([a-z0-9]+)\.appsync-api/)?.[1];
}
if (!apiId) {
  console.error('No se pudo derivar el apiId.');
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

function sandboxSuffix(): string {
  const names: string[] = JSON.parse(aws(['dynamodb', 'list-tables'])).TableNames;
  for (const name of names.filter((t) => t.startsWith('Categories-'))) {
    const arn = JSON.parse(
      aws(['dynamodb', 'describe-table', '--table-name', name]),
    ).Table.TableArn;
    const tags: { Key: string; Value: string }[] = JSON.parse(
      aws(['dynamodb', 'list-tags-of-resource', '--resource-arn', arn]),
    ).Tags;
    if (tags.some((t) => t.Key === 'amplify:deployment-type' && t.Value === 'sandbox')) {
      return name.replace(/^Categories-/, '').replace(/-NONE$/, '');
    }
  }
  throw new Error('No se encontró tabla Categories-* de sandbox.');
}

const suffix = apiIdArg ? apiId : sandboxSuffix();
const tableName = (model: string) => `${model}-${suffix}-NONE`;

const S = (v: string) => ({ S: v });
const B = (v: boolean) => ({ BOOL: v });
const N = (v: number) => ({ N: String(v) });
const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

// ---- Usuarios Cognito (idempotente) ----
interface DemoUser {
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  bio: string;
  city: string;
  commune: string;
  modality: string;
}

const USERS: DemoUser[] = [
  {
    email: 'camila.demo@talentocircular.cl',
    firstName: 'Camila',
    lastName: 'Rojas',
    displayName: 'Camila Rojas',
    bio: 'Diseñadora freelance, 6 años creando marcas para emprendimientos.',
    city: 'Santiago',
    commune: 'Providencia',
    modality: 'HYBRID',
  },
  {
    email: 'diego.demo@talentocircular.cl',
    firstName: 'Diego',
    lastName: 'Fuentes',
    displayName: 'Diego Fuentes',
    bio: 'Profe de inglés, quiero lanzar mi academia online.',
    city: 'Santiago',
    commune: 'Ñuñoa',
    modality: 'ONLINE',
  },
  {
    email: 'valentina.demo@talentocircular.cl',
    firstName: 'Valentina',
    lastName: 'Soto',
    displayName: 'Valentina Soto',
    bio: 'Soporte TI y redes, ex-informática de retail.',
    city: 'Valparaíso',
    commune: 'Viña del Mar',
    modality: 'HYBRID',
  },
  {
    email: 'andres.demo@talentocircular.cl',
    firstName: 'Andrés',
    lastName: 'Paredes',
    displayName: 'Andrés Paredes',
    bio: 'Maestro gasfiter y electricista certificado SEC.',
    city: 'Concepción',
    commune: 'Concepción',
    modality: 'IN_PERSON',
  },
  {
    email: 'francisca.demo@talentocircular.cl',
    firstName: 'Francisca',
    lastName: 'Mellado',
    displayName: 'Francisca Mellado',
    bio: 'Community manager y fotógrafa de producto.',
    city: 'Santiago',
    commune: 'La Reina',
    modality: 'ONLINE',
  },
  {
    email: 'rodrigo.demo@talentocircular.cl',
    firstName: 'Rodrigo',
    lastName: 'Campos',
    displayName: 'Rodrigo Campos',
    bio: 'Instructor de yoga y coach de hábitos.',
    city: 'Valparaíso',
    commune: 'Valparaíso',
    modality: 'HYBRID',
  },
];

function ensureUser(email: string): string {
  try {
    const res = JSON.parse(
      aws(['cognito-idp', 'admin-get-user', '--user-pool-id', POOL, '--username', email]),
    );
    return res.Username as string;
  } catch {
    const res = JSON.parse(
      aws([
        'cognito-idp', 'admin-create-user',
        '--user-pool-id', POOL,
        '--username', email,
        '--message-action', 'SUPPRESS',
        '--user-attributes', `Name=email,Value=${email}`, 'Name=email_verified,Value=true',
      ]),
    );
    const sub = res.User.Username as string;
    aws(['cognito-idp', 'admin-set-user-password', '--user-pool-id', POOL, '--username', email, '--password', PASS, '--permanent']);
    aws(['cognito-idp', 'admin-add-user-to-group', '--user-pool-id', POOL, '--username', email, '--group-name', 'USER']);
    return sub;
  }
}

const now = new Date().toISOString();
const put = (table: string, item: Record<string, unknown>) =>
  aws(['dynamodb', 'put-item', '--table-name', tableName(table), '--item', JSON.stringify(item)]);

// ---- Filas Users ----
const subs: Record<string, string> = {};
for (const u of USERS) {
  const sub = ensureUser(u.email);
  subs[u.email] = sub;
  put('Users', {
    ...{ __typename: S('Users'), createdAt: S(now), updatedAt: S(now) },
    id: S(sub),
    cognitoSub: S(sub),
    firstName: S(u.firstName),
    lastName: S(u.lastName),
    displayName: S(u.displayName),
    email: S(u.email),
    bio: S(u.bio),
    city: S(u.city),
    commune: S(u.commune),
    modality: S(u.modality),
    countryCode: S('CL'),
    status: S('ACTIVE'),
    profileCompleted: B(true),
    ratingCount: N(0),
    ratingSum: N(0),
    fulfillmentSum: N(0),
    communicationSum: N(0),
    completedExchanges: N(0),
    version: N(1),
  });
  console.log('user:', u.displayName, sub);
}

const skill = (cat: string, name: string) =>
  `skill_${cat}_${name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-')}`;

// ---- Publicaciones ----
let i = 0;
function offer(owner: string, catSlug: string, skillName: string, o: { title: string; description: string; modality?: string; city?: string; commune?: string; hours: number; availability?: string }) {
  i += 1;
  const created = new Date(Date.now() - i * 3_600_000).toISOString();
  const categoryId = `cat_${catSlug}`;
  const skillId = skill(catSlug, skillName);
  const city = o.city ?? 'Santiago';
  put('Offers', {
    __typename: S('Offers'), createdAt: S(created), updatedAt: S(created),
    id: S(`offer-demo-${i}`),
    ownerId: S(owner),
    skillId: S(skillId),
    categoryId: S(categoryId),
    title: S(o.title),
    description: S(o.description),
    modality: S(o.modality ?? 'ONLINE'),
    city: S(city),
    commune: S(o.commune ?? ''),
    estimatedHours: N(o.hours),
    availability: S(o.availability ?? 'A convenir'),
    status: S('ACTIVE'),
    searchText: S(norm(`${o.title} ${o.description} ${skillName}`)),
    gsiStatusCreated: S(`ACTIVE#${created}`),
    version: N(1),
  });
}
function need(owner: string, catSlug: string, skillName: string, n: { title: string; description: string; modality?: string; city?: string; commune?: string; hours: number; deadline: string }) {
  i += 1;
  const created = new Date(Date.now() - i * 3_600_000).toISOString();
  const categoryId = `cat_${catSlug}`;
  const skillId = skill(catSlug, skillName);
  put('Needs', {
    __typename: S('Needs'), createdAt: S(created), updatedAt: S(created),
    id: S(`need-demo-${i}`),
    ownerId: S(owner),
    skillId: S(skillId),
    categoryId: S(categoryId),
    title: S(n.title),
    description: S(n.description),
    modality: S(n.modality ?? 'ONLINE'),
    city: S(n.city ?? 'Santiago'),
    commune: S(n.commune ?? ''),
    expectedHours: N(n.hours),
    deadline: S(n.deadline),
    status: S('ACTIVE'),
    searchText: S(norm(`${n.title} ${n.description} ${skillName}`)),
    gsiStatusCreated: S(`ACTIVE#${created}`),
    version: N(1),
  });
}

const camila = subs['camila.demo@talentocircular.cl']!;
const diego = subs['diego.demo@talentocircular.cl']!;
const valentina = subs['valentina.demo@talentocircular.cl']!;
const andres = subs['andres.demo@talentocircular.cl']!;
const francisca = subs['francisca.demo@talentocircular.cl']!;
const rodrigo = subs['rodrigo.demo@talentocircular.cl']!;

// Ofertas (~10)
offer(camila, 'diseno-y-creatividad', 'Identidad visual', { title: 'Identidad visual para tu emprendimiento', description: 'Logo, paleta y manual de marca listo para usar en redes y packaging.', modality: 'HYBRID', commune: 'Providencia', hours: 8, availability: 'Tardes entre semana' });
offer(diego, 'educacion-e-idiomas', 'Inglés', { title: 'Clases de inglés conversacional y de negocios', description: 'Sesiones online de 60 min, nivel intermedio a avanzado. Material incluido.', commune: 'Ñuñoa', hours: 1 });
offer(valentina, 'tecnologia-y-soporte-ti', 'Soporte TI', { title: 'Soporte TI a domicilio y remoto', description: 'Formateo, respaldo, redes Wi-Fi y diagnóstico de notebooks.', modality: 'HYBRID', city: 'Valparaíso', commune: 'Viña del Mar', hours: 2 });
offer(andres, 'oficios-y-reparaciones', 'Gasfitería', { title: 'Gasfitería: filtraciones e instalaciones', description: 'Reparación de llaves, WC, calefont e instalaciones menores.', modality: 'IN_PERSON', city: 'Concepción', commune: 'Concepción', hours: 3 });
offer(francisca, 'marketing-y-negocios', 'Redes sociales', { title: 'Gestión de Instagram para pymes', description: 'Plan mensual: parrilla, 12 posts y reporte simple.', commune: 'La Reina', hours: 10 });
offer(rodrigo, 'bienestar-y-desarrollo-personal', 'Yoga', { title: 'Clases de yoga para principiantes', description: 'Sesiones presenciales en parque u online, enfocadas en espalda y respiración.', modality: 'HYBRID', city: 'Valparaíso', commune: 'Valparaíso', hours: 1 });
offer(camila, 'diseno-y-creatividad', 'Ilustración', { title: 'Ilustración digital para redes', description: 'Pack de 5 ilustraciones con tu identidad.', modality: 'ONLINE', commune: 'Providencia', hours: 6 });
offer(andres, 'oficios-y-reparaciones', 'Electricidad', { title: 'Electricidad: enchufes, lámparas y tableros', description: 'Trabajos eléctricos menores con certificación SEC.', modality: 'IN_PERSON', city: 'Concepción', commune: 'Concepción', hours: 2 });
offer(francisca, 'marketing-y-negocios', 'Fotografía de producto', { title: 'Fotos de producto para tu tienda', description: 'Sesión de 20 fotos editadas, fondo blanco o lifestyle.', modality: 'IN_PERSON', commune: 'La Reina', hours: 4 });
offer(rodrigo, 'bienestar-y-desarrollo-personal', 'Coaching', { title: 'Coach de hábitos: 4 semanas', description: 'Plan semanal con seguimiento por WhatsApp.', modality: 'ONLINE', city: 'Valparaíso', commune: 'Valparaíso', hours: 4 });

// Necesidades (~8)
need(camila, 'educacion-e-idiomas', 'Inglés', { title: 'Clases de inglés para negocios', description: 'Quiero llevar mi inglés a nivel conversacional para atender clientes gringos.', commune: 'Providencia', hours: 2, deadline: '2026-02-28' });
need(diego, 'diseno-y-creatividad', 'Identidad visual', { title: 'Logo y marca para mi academia', description: 'Necesito identidad completa: logo, paleta y templates para Instagram.', commune: 'Ñuñoa', hours: 8, deadline: '2026-01-31' });
need(valentina, 'bienestar-y-desarrollo-personal', 'Yoga', { title: 'Yoga para dolor de espalda', description: 'Busco clases suaves 2 veces por semana.', city: 'Valparaíso', commune: 'Viña del Mar', hours: 2, deadline: '2026-02-15' });
need(andres, 'tecnologia-y-soporte-ti', 'Desarrollo web', { title: 'Página web simple para mi negocio', description: 'Landing con fotos de trabajos y formulario de contacto.', city: 'Concepción', commune: 'Concepción', hours: 6, deadline: '2026-02-28' });
need(francisca, 'marketing-y-negocios', 'Contabilidad básica', { title: 'Ordenar mi contabilidad freelance', description: 'Ayuda con boletas, gastos y una planilla simple.', commune: 'La Reina', hours: 3, deadline: '2026-01-31' });
need(rodrigo, 'marketing-y-negocios', 'Redes sociales', { title: 'Estrategia de Instagram para mis clases', description: 'Quiero llenar mis cupos: parrilla y pauta básica.', city: 'Valparaíso', commune: 'Valparaíso', hours: 5, deadline: '2026-02-15' });
need(valentina, 'educacion-e-idiomas', 'Matemáticas', { title: 'Tutoría de matemáticas para mi hija', description: '2° medio, funciones y probabilidad.', city: 'Valparaíso', commune: 'Viña del Mar', hours: 4, deadline: '2026-03-15' });
need(andres, 'oficios-y-reparaciones', 'Carpintería', { title: 'Repisa a medida para taller', description: 'Busco a alguien que fabrique e instale una repisa de 2 metros.', city: 'Concepción', commune: 'Concepción', hours: 3, deadline: '2026-02-20' });

console.log(`Demo sembrada: ${USERS.length} usuarios, ${i} publicaciones.`);

// ---- Limpieza: filas huérfanas de demos anteriores ----
for (const [table, id] of [
  ['Offers', '1afa813e-8ce1-4a0c-9909-6144994ea92d'],
  ['Needs', '7041950f-d191-44c0-8b1a-51533099d970'],
] as const) {
  try {
    aws(['dynamodb', 'delete-item', '--table-name', tableName(table), '--key', JSON.stringify({ id: S(id) })]);
    console.log(`borrado huérfano ${table} ${id}`);
  } catch {
    /* ya no existe */
  }
}
