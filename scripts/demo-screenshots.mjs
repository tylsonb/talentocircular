import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const aws = (a) => execFileSync('aws', [...a, '--profile', 'tbellodev', '--region', 'us-east-2'], { encoding: 'utf8' });
const POOL = 'us-east-2_VpJz5Wbnk';
const BASE = 'http://localhost:3000';
const SHOTS = 'e2e/screenshots';
mkdirSync(SHOTS, { recursive: true });

const email = `demo-${Date.now()}@talentocircular.dev`;
const password = 'Demo!Passw0rd1';
aws(['cognito-idp', 'admin-create-user', '--user-pool-id', POOL, '--username', email, '--message-action', 'SUPPRESS']);
aws(['cognito-idp', 'admin-set-user-password', '--user-pool-id', POOL, '--username', email, '--password', password, '--permanent']);
aws(['cognito-idp', 'admin-update-user-attributes', '--user-pool-id', POOL, '--username', email, '--user-attributes', 'Name=email,Value=' + email, 'Name=email_verified,Value=true']);
aws(['cognito-idp', 'admin-add-user-to-group', '--user-pool-id', POOL, '--username', email, '--group-name', 'USER']);
console.log('user:', email);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await shot('01-landing');

  await page.goto(`${BASE}/explorar`, { waitUntil: 'networkidle' });
  await shot('02-explorar-guest');

  // sign in
  await page.goto(`${BASE}/iniciar-sesion`);
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('button[type=submit]');
  await page.waitForURL(/onboarding|dashboard/, { timeout: 30000 });
  console.log('after login:', page.url());

  await page.goto(BASE + '/onboarding');
  if (await page.locator('#displayName').count()) {
    await page.fill('#displayName', 'Maria Demo');
    await page.fill('#firstName', 'Maria');
    await page.fill('#lastName', 'Demo');
    await page.fill('#bio', 'Disenadora freelance. Ofrezco identidad visual y busco clases de ingles.');
    await page.fill('#city', 'Santiago');
    await page.fill('#commune', 'Providencia');
    await page.selectOption('#modality', { label: 'Hibrida' }).catch(async () => {
      await page.selectOption('#modality', 'HYBRID');
    });
    await page.click('button[type=submit]');
    await page.waitForURL(/dashboard/, { timeout: 30000 });
  }
  await page.waitForLoadState('networkidle');
  await shot('03-dashboard');

  // create offer
  await page.goto(`${BASE}/mis-ofertas/nueva`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  console.log('nueva url:', page.url());
  console.log('hasCategory:', await page.locator('#categoryId').count(), 'bodySnippet:', (await page.locator('body').innerText()).slice(0,200));
  await shot('dbg-nueva');
  await page.selectOption('#categoryId', { index: 1 });
  await page.waitForTimeout(1500);
  await page.selectOption('#skillId', { index: 1 });
  await page.fill('#title', 'Dise�o de logo e identidad visual');
  await page.fill('#description', 'Creo el logo y la identidad visual completa de tu emprendimiento: paleta, tipograf�a y manual b�sico de uso.');
  await page.selectOption('#modality', { index: 1 });
  await page.fill('#city', 'Santiago');
  await page.fill('#commune', 'Providencia');
  await page.fill('#estimatedHours', '6');
  await page.fill('#availability', 'Tardes entre semana');
  await page.click('button[type=submit]');
  await page.waitForURL(/mis-ofertas$/, { timeout: 30000 });
  await page.waitForLoadState('networkidle');
  await shot('04-mis-ofertas');

  // create need
  await page.goto(`${BASE}/mis-necesidades/nueva`, { waitUntil: 'networkidle' });
  await page.selectOption('#categoryId', { index: 3 });
  await page.waitForTimeout(1500);
  await page.selectOption('#skillId', { index: 1 });
  await page.fill('#title', 'Clases de ingles conversacional');
  await page.fill('#description', 'Busco practicar ingles conversacional nivel intermedio, dos sesiones por semana.');
  await page.selectOption('#modality', { index: 1 });
  await page.fill('#city', 'Santiago');
  await page.fill('#commune', 'Providencia');
  await page.fill('#expectedHours', '4');
  await page.fill('#deadline', '2026-01-15');
  await page.click('button[type=submit]');
  await page.waitForURL(/mis-necesidades$/, { timeout: 30000 });
  await page.waitForLoadState('networkidle');
  await shot('05-mis-necesidades');

  // explorar + detail
  await page.goto(`${BASE}/explorar`, { waitUntil: 'networkidle' });
  await shot('06-explorar');
  const card = page.locator('a[href*="/explorar/ofertas/"]').first();
  if (await card.count()) {
    await card.click();
    await page.waitForLoadState('networkidle');
    await shot('07-oferta-detalle');
    console.log('detail:', page.url());
  } else {
    console.log('NO OFFER CARD FOUND');
  }
  console.log('done');
} finally {
  await browser.close();
  aws(['cognito-idp', 'admin-delete-user', '--user-pool-id', POOL, '--username', email]);
}





