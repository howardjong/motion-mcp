import type { Page } from 'playwright';
import type { MotionSpec } from '../types.ts';
import { driveToState, cleanupState } from './state-driver.ts';
import { mkdirSync } from 'fs';
import { join } from 'path';

export async function captureStateScreenshots(
  page: Page,
  spec: MotionSpec,
  outDir: string
): Promise<Record<string, string>> {
  mkdirSync(outDir, { recursive: true });
  const screenshots: Record<string, string> = {};

  const states = Object.keys(spec.behavior.stateMachine.states);

  for (const state of states) {
    await driveToState(page, spec, state);
    const path = join(outDir, `${state}.png`);
    await page.screenshot({ path, fullPage: true });
    screenshots[state] = path;
    await cleanupState(page, state);
    // Return to idle between states
    await driveToState(page, spec, 'idle');
  }

  return screenshots;
}
