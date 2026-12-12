import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import {
  adminConfirmSignUp,
  adminDeleteUser,
  adminListGroupsForUser,
  decodeJwtPayload,
  findUsernameByEmail,
  tryUpdateUserAttributes,
  userPoolClientId,
} from './helpers/cognito';

const PASSWORD = 'E2eClaveTemporal1';
const email = `e2e+${Date.now()}@example.com`;
let username: string;

async function signInViaUi(page: Page, next?: string) {
  const url = next
    ? `/iniciar-sesion?next=${encodeURIComponent(next)}`
    : '/iniciar-sesion';
  await page.goto(url);
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

async function accessTokenFromCookies(
  context: BrowserContext,
): Promise<string> {
  const cookies = await context.cookies('http://localhost:3000');
  const token = cookies.find(
    (c) =>
      c.name.startsWith(`CognitoIdentityServiceProvider.${userPoolClientId}.`) &&
      c.name.endsWith('.accessToken'),
  );
  if (!token) throw new Error('accessToken cookie no encontrada');
  return decodeURIComponent(token.value);
}

test.describe.serial('Entrega 2 — autenticación (sandbox)', () => {
  test.afterAll(() => {
    if (username) {
      try {
        adminDeleteUser(username);
      } catch {
        // limpieza best-effort
      }
    }
  });

  test('1. registro → confirmación (AdminConfirmSignUp) → login → /dashboard', async ({
    page,
  }) => {
    await page.goto('/registro');
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Confirmar contraseña').fill(PASSWORD);
    await page.getByRole('button', { name: 'Registrarse' }).click();

    await expect(page).toHaveURL(/\/confirmar-correo/);
    await expect(
      page.getByText('Si el correo es válido, te enviamos un código'),
    ).toBeVisible();

    username = findUsernameByEmail(email);
    adminConfirmSignUp(username);

    // El post-confirmation corre en la confirmación → usuario en grupo USER
    await expect.poll(() => adminListGroupsForUser(username)).toContain('USER');

    await signInViaUi(page);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator('header')).toContainText(email);
  });

  test('2. usuario USER no puede entrar a /admin (404)', async ({ page }) => {
    await signInViaUi(page);
    await expect(page).toHaveURL(/\/dashboard/);
    const response = await page.goto('/admin');
    expect(response?.status()).toBe(404);
  });

  test('3. sin sesión, /dashboard redirige a /iniciar-sesion?next=%2Fdashboard', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(
      /\/iniciar-sesion\?next=%2Fdashboard/,
    );
  });

  test('4. cookie de Cognito adulterada → redirige igual', async ({
    context,
    page,
  }) => {
    const base = `CognitoIdentityServiceProvider.${userPoolClientId}.fakeuser`;
    const common = {
      domain: 'localhost',
      path: '/',
      expires: Math.floor(Date.now() / 1000) + 3600,
      httpOnly: false,
      secure: false,
      sameSite: 'Lax' as const,
    };
    await context.addCookies([
      { ...common, name: `${base}.accessToken`, value: 'tampered' },
      { ...common, name: `${base}.idToken`, value: 'tampered' },
      { ...common, name: `${base}.refreshToken`, value: 'tampered' },
      {
        ...common,
        name: `CognitoIdentityServiceProvider.${userPoolClientId}.LastAuthUser`,
        value: 'fakeuser',
      },
    ]);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/iniciar-sesion/);
  });

  test('5. CS-04: no puede escribir atributo tipo rol; solo grupo USER', async ({
    page,
    context,
  }) => {
    await signInViaUi(page);
    await expect(page).toHaveURL(/\/dashboard/);

    const accessToken = await accessTokenFromCookies(context);
    const payload = decodeJwtPayload(accessToken);
    expect(payload['cognito:groups']).toContain('USER');
    expect(adminListGroupsForUser(username)).toEqual(['USER']);

    const res = tryUpdateUserAttributes(accessToken, 'custom:role', 'ADMIN');
    expect(res.ok).toBe(false);
    expect(adminListGroupsForUser(username)).toEqual(['USER']);
  });

  test('6. open redirect: ?next=//evil.com cae en /dashboard', async ({
    page,
  }) => {
    await signInViaUi(page, '//evil.com');
    await expect(page).toHaveURL(/\/dashboard/);
    expect(new URL(page.url()).origin).toBe('http://localhost:3000');
  });
});
