import type { Browser } from 'playwright';
import type { MotionSpec, CheckResult } from '../types.ts';
import { pathToFileURL } from 'url';

export async function testReducedMotion(
  browser: Browser,
  htmlPath: string,
  spec: MotionSpec
): Promise<CheckResult[]> {
  const context = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();

  const fileUrl = pathToFileURL(htmlPath).href;
  await page.goto(fileUrl, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  const results: CheckResult[] = [];
  const roles = Object.keys(spec.contract.roles);

  // Check that all roles have transitionDuration === "0s"
  for (const role of roles) {
    const hasElement = await page.locator(`[data-role="${role}"]`).count();
    if (hasElement === 0) continue;

    const duration = await page.evaluate(
      (role: string) => {
        const el = document.querySelector(`[data-role="${role}"]`);
        if (!el) return null;
        return getComputedStyle(el as HTMLElement).transitionDuration;
      },
      role
    );

    if (duration === null) continue;

    // Check if all durations are 0s
    const allZero = duration
      .split(',')
      .map((d: string) => d.trim())
      .every((d: string) => d === '0s' || d === '0ms');

    results.push({
      checkId: `reducedMotion.${role}.transitionDuration`,
      passed: allZero,
      expected: '0s',
      actual: duration,
      state: 'reduced-motion',
      message: allZero
        ? `Reduced motion: ${role} transitions disabled`
        : `Reduced motion: ${role} still has transition ${duration}`,
    });
  }

  await context.close();
  return results;
}
