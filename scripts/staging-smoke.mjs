// Smoke READ-ONLY sobre staging: login, dashboard, coincidencias, explorar.
// No crea propuestas ni modifica datos.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = 'https://develop.d365m1ru45ipp0.amplifyapp.com';
const PASS = process.env.DEMO_PASSWORD ?? 'Demo-Hack-2026!';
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
  await page.waitForURL(/dashboard|onboarding/, { timeout: 60000 });
}

// --- Camila ---
await login('camila.demo@talentocircular.cl');
await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
await shot('staging-dashboard-camila');

await page.goto(`${BASE}/coincidencias`, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await shot('staging-coincidencias-camila');
const first = page.locator('article').first();
const txt = await first.innerText().catch(() => '(sin cards)');
console.log('camila first match:', txt.split('\n').slice(0, 4).join(' | '));
console.log('diego reciprocal first?', /Rec[ií]proca/.test(txt) && /Diego Fuentes/.test(txt));

// Explorar (guest-visible data, logged in is fine)
await page.goto(`${BASE}/explorar`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
await shot('staging-explorar');
const offerLink = page.locator('a[href*="/explorar/ofertas/"]').first();
const href = await offerLink.getAttribute('href');
await page.goto(`${BASE}${href}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await shot('staging-oferta-detalle');

// --- Diego ---
await ctx.clearCookies();
await login('diego.demo@talentocircular.cl');
await page.goto(`${BASE}/coincidencias`, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await shot('staging-coincidencias-diego');
const firstD = await page.locator('article').first().innerText().catch(() => '(sin cards)');
console.log('diego first match:', firstD.split('\n').slice(0, 4).join(' | '));

await browser.close();
console.log('staging smoke done');
