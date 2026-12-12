// Smoke del bloque admin + IA sobre el sandbox local (localhost:3000).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:3000';
const PASS = 'Demo-Hack-2026!';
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
  await page.waitForURL(/dashboard|onboarding/, { timeout: 40000 });
}

// --- ADMIN: panel ---
await login('admin.demo@talentocircular.cl');
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await shot('admin-01-metricas');
await page.click('button:has-text("Intercambios")');
await page.waitForTimeout(1500);
await shot('admin-02-intercambios');
await page.click('button:has-text("Ofertas")');
await page.waitForTimeout(1500);
await shot('admin-03-publicaciones');
await ctx.clearCookies();

// --- Camila: asistente IA en nueva oferta ---
await login('camila.demo@talentocircular.cl');
await page.goto(`${BASE}/mis-ofertas/nueva`, { waitUntil: 'networkidle' });
await shot('ia-01-form-vacio');
await page.fill('div:has-text("Asistente de redacción") >> textarea', 'doy clases de guitarra para principiantes los sábados');
await page.click('button:has-text("Ayúdame a redactar")');
await page.waitForSelector('text=Redactando…', { state: 'detached', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(2000);
await shot('ia-02-form-relleno');
const title = await page.inputValue('#title').catch(() => '');
console.log('AI title:', title);

// --- Camila: sugerir propuesta ---
await page.goto(`${BASE}/explorar`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await page.locator('a[href*="/explorar/ofertas/"]').nth(1).click();
await page.waitForLoadState('networkidle');
await page.locator('a:has-text("Proponer intercambio")').first().click();
await page.waitForLoadState('networkidle');
await page.waitForTimeout(1000);
await shot('ia-03-propuesta-form');
await page.selectOption('#myOfferId', { index: 1 });
await page.click('button:has-text("Sugerir propuesta")');
await page.waitForSelector('text=Sugiriendo…', { state: 'detached', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(2000);
await shot('ia-04-propuesta-rellena');
console.log('proposal msg len:', (await page.locator('#message').inputValue().catch(() => '')).length);

await browser.close();
console.log('admin/ia smoke done');
