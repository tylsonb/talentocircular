// Smoke E2E del flujo de intercambio: Camila propone → Diego acepta → inician →
// ambos confirman → COMPLETED. Toma screenshots en e2e/screenshots/.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:3000';
const PASS = process.env.DEMO_PASSWORD ?? 'Demo-Hack-2026!';
const CAMILA = 'camila.demo@talentocircular.cl';
const DIEGO = 'diego.demo@talentocircular.cl';
const SHOTS = 'e2e/screenshots';
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });

async function login(email) {
  await page.goto(`${BASE}/iniciar-sesion`);
  await page.fill('#email', email);
  await page.fill('#password', PASS);
  await page.click('button[type=submit]');
  await page.waitForURL(/dashboard|onboarding/, { timeout: 30000 });
}
async function signOut() {
  await ctx.clearCookies();
}

// Landing con la fuente corregida
await page.goto(BASE, { waitUntil: 'networkidle' });
await shot('10-landing-fontfix');

// --- Camila: coincidencias ---
await login(CAMILA);
await page.goto(`${BASE}/coincidencias`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await shot('11-coincidencias');
const firstBadge = await page.locator('article').first().innerText();
console.log('first match card:', firstBadge.split('\n').slice(0, 3).join(' | '));

// --- Camila propone sobre la oferta de inglés de Diego ---
const proposeLink = page.locator('article:has-text("inglés"), article:has-text("Inglés")').locator('a:has-text("Proponer intercambio")').first();
await proposeLink.click();
await page.waitForLoadState('networkidle');
console.log('nueva propuesta url:', page.url());
await page.selectOption('#myOfferId', { index: 1 });
await page.fill('#message', 'Hola Diego, me encanta tu propuesta de inglés. Te puedo diseñar toda la identidad de tu academia.');
await shot('12-propuesta-nueva');
await page.click('button[type=submit]');
await page.waitForURL(/propuestas$/, { timeout: 30000 });
await page.waitForLoadState('networkidle');
await page.waitForTimeout(1000);
await shot('13-propuestas-camila');
await signOut();

// --- Diego acepta ---
await login(DIEGO);
await page.goto(`${BASE}/propuestas`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await shot('14-propuestas-diego');
await page.click('button:has-text("Aceptar")');
await page.waitForURL(/intercambios\//, { timeout: 30000 });
await page.waitForLoadState('networkidle');
const agrUrl = page.url();
console.log('agreement:', agrUrl);
await shot('15-intercambio-aceptado');
await page.click('button:has-text("Iniciar intercambio")');
await page.waitForTimeout(1500);
await shot('16-intercambio-en-curso');
await page.click('button:has-text("Confirmar cumplimiento")');
await page.waitForTimeout(1500);
await shot('17-intercambio-diego-confirmo');
await signOut();

// --- Camila confirma ---
await login(CAMILA);
await page.goto(agrUrl, { waitUntil: 'networkidle' });
await page.click('button:has-text("Confirmar cumplimiento")');
await page.waitForTimeout(1500);
await shot('18-intercambio-completado');
const body = await page.locator('body').innerText();
console.log('completed?', body.includes('completado') || body.includes('Completado'));
await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
await shot('19-dashboard');

await browser.close();
console.log('smoke done');
