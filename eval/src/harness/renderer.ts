import type { Browser, Page } from 'playwright';
import { pathToFileURL } from 'url';

export interface RenderResult {
  page: Page;
  consoleErrors: string[];
}

export async function renderGeneration(
  browser: Browser,
  htmlPath: string,
  viewport: { width: number; height: number }
): Promise<RenderResult> {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();

  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });

  const fileUrl = pathToFileURL(htmlPath).href;
  await page.goto(fileUrl, { waitUntil: 'networkidle' });

  // Wait for page to settle
  await page.waitForTimeout(500);

  return { page, consoleErrors };
}
