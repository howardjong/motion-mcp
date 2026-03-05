import type { Page } from 'playwright';
import type { MotionSpec } from '../types.ts';

function getMaxTransitionDuration(spec: MotionSpec): number {
  let maxDuration = 0;
  for (const state of Object.values(spec.behavior.stateMachine.states)) {
    if (state.transition && state.transition.durationMs > maxDuration) {
      maxDuration = state.transition.durationMs;
    }
  }
  return maxDuration;
}

export async function driveToState(
  page: Page,
  spec: MotionSpec,
  state: string
): Promise<void> {
  const waitMs = getMaxTransitionDuration(spec) + 100;

  switch (state) {
    case 'idle': {
      await page.mouse.move(0, 0);
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      });
      await page.waitForTimeout(waitMs);
      break;
    }

    case 'hover': {
      const row = page.locator('[data-role="row"]').first();
      await row.hover();
      await page.waitForTimeout(waitMs);
      break;
    }

    case 'focus': {
      const row = page.locator('[data-role="row"]').first();
      await row.focus();
      await page.waitForTimeout(waitMs);
      break;
    }

    case 'active': {
      const row = page.locator('[data-role="row"]').first();
      const box = await row.boundingBox();
      if (!box) throw new Error('Row element not visible');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(waitMs);
      // Don't release mouse - active state needs to persist during extraction
      break;
    }

    case 'pointerTracking': {
      const row = page.locator('[data-role="row"]').first();
      const box = await row.boundingBox();
      if (!box) throw new Error('Row element not visible');
      // Move to center of row
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(waitMs);
      break;
    }

    case 'pointerExit': {
      const row = page.locator('[data-role="row"]').first();
      const box = await row.boundingBox();
      if (!box) throw new Error('Row element not visible');
      // Enter row center first
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(100);
      // Then exit
      await page.mouse.move(0, 0);
      await page.waitForTimeout(waitMs);
      break;
    }

    case 'siblingDeemphasis': {
      // Hover the first row, then we'll probe the second row
      const rows = page.locator('[data-role="row"]');
      const firstRow = rows.nth(0);
      await firstRow.hover();
      await page.waitForTimeout(waitMs);
      break;
    }

    case 'sync': {
      // Same as focus - triggers focus-within on row
      const row = page.locator('[data-role="row"]').first();
      await row.focus();
      await page.waitForTimeout(waitMs);
      break;
    }

    default: {
      // Try hover as a fallback for unknown states
      const row = page.locator('[data-role="row"]').first();
      await row.hover();
      await page.waitForTimeout(waitMs);
      break;
    }
  }
}

export async function cleanupState(
  page: Page,
  state: string
): Promise<void> {
  switch (state) {
    case 'active':
      await page.mouse.up();
      break;
    case 'hover':
    case 'pointerTracking':
    case 'siblingDeemphasis':
      await page.mouse.move(0, 0);
      break;
    case 'focus':
    case 'sync':
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      });
      break;
  }
  await page.waitForTimeout(100);
}
