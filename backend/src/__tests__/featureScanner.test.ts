import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { scanFeatures } from '../services/featureScanner.service.js';
import { cleanupDir, createTempDir, writeText } from './helpers.js';

describe('scanFeatures', () => {
  let root: string;

  beforeEach(async () => {
    root = await createTempDir('feature-fixture-');
  });

  afterEach(async () => {
    await cleanupDir(root);
  });

  it('detects Authentication from controllers, services, routes, and pages', async () => {
    await writeText(
      path.join(root, 'src', 'controllers', 'AuthController.ts'),
      `export class AuthController {}\n`
    );
    await writeText(
      path.join(root, 'src', 'services', 'auth.service.ts'),
      `export const login = () => {};\n`
    );
    await writeText(
      path.join(root, 'src', 'routes', 'auth.routes.ts'),
      `import { Router } from 'express';\n` +
        `const router = Router();\n` +
        `router.post('/auth/login', () => {});\n` +
        `router.post('/auth/register', () => {});\n` +
        `export default router;\n`
    );
    await writeText(
      path.join(root, 'src', 'pages', 'LoginPage.tsx'),
      `export default function LoginPage() { return null; }\n`
    );

    const features = await scanFeatures(root);
    const auth = features.find((f) => f.name === 'Authentication');

    expect(auth).toBeDefined();
    expect(auth!.confidence).toBeGreaterThanOrEqual(0.7);
    expect(auth!.files.some((f) => f.includes('AuthController'))).toBe(true);
    expect(auth!.files.some((f) => f.includes('auth.service'))).toBe(true);
    expect(auth!.routes.some((r) => r.includes('login'))).toBe(true);
  });

  it('detects Users from NestJS-style controller routes', async () => {
    await writeText(
      path.join(root, 'src', 'users', 'users.controller.ts'),
      `@Controller('users')\n` +
        `export class UsersController {\n` +
        `  @Get(':id')\n` +
        `  findOne() {}\n` +
        `  @Get('profile')\n` +
        `  profile() {}\n` +
        `}\n`
    );
    await writeText(
      path.join(root, 'src', 'users', 'users.service.ts'),
      `export class UsersService {}\n`
    );

    const features = await scanFeatures(root);
    const users = features.find((f) => f.name === 'Users');

    expect(users).toBeDefined();
    expect(users!.confidence).toBeGreaterThanOrEqual(0.5);
    expect(users!.routes.some((r) => /users|profile/.test(r))).toBe(true);
  });

  it('detects Payments from feature folder and components', async () => {
    await writeText(
      path.join(root, 'src', 'features', 'payments', 'CheckoutForm.tsx'),
      `export function CheckoutForm() { return null; }\n`
    );
    await writeText(
      path.join(root, 'src', 'features', 'payments', 'stripe.service.ts'),
      `export const charge = () => {};\n`
    );

    const features = await scanFeatures(root);
    const payments = features.find((f) => f.name === 'Payments');

    expect(payments).toBeDefined();
    expect(payments!.confidence).toBeGreaterThanOrEqual(0.5);
    expect(payments!.files.length).toBeGreaterThan(0);
  });

  it('extracts Next.js app-router file-based routes', async () => {
    await writeText(
      path.join(root, 'app', 'auth', 'login', 'page.tsx'),
      `export default function Page() { return null; }\n`
    );
    await writeText(
      path.join(root, 'app', 'dashboard', 'page.tsx'),
      `export default function Page() { return null; }\n`
    );

    const features = await scanFeatures(root);
    const auth = features.find((f) => f.name === 'Authentication');
    const admin = features.find((f) => f.name === 'Admin');

    expect(auth).toBeDefined();
    expect(auth!.routes).toEqual(expect.arrayContaining(['/auth/login']));
    expect(admin).toBeDefined();
    expect(admin!.routes).toEqual(expect.arrayContaining(['/dashboard']));
  });

  it('returns features sorted by confidence descending', async () => {
    await writeText(
      path.join(root, 'src', 'controllers', 'AuthController.php'),
      `<?php\nclass AuthController {}\n`
    );
    await writeText(
      path.join(root, 'src', 'routes', 'web.php'),
      `<?php\nRoute::get('/login', [AuthController::class, 'login']);\n` +
        `Route::post('/logout', [AuthController::class, 'logout']);\n`
    );
    await writeText(
      path.join(root, 'src', 'components', 'SearchBar.tsx'),
      `export function SearchBar() { return null; }\n`
    );

    const features = await scanFeatures(root);

    expect(features.length).toBeGreaterThan(0);
    for (let i = 1; i < features.length; i += 1) {
      expect(features[i - 1]!.confidence).toBeGreaterThanOrEqual(
        features[i]!.confidence
      );
    }
  });

  it('rejects missing repository paths', async () => {
    await expect(scanFeatures(path.join(root, 'missing'))).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
