import type { AcceptanceCheck, CheckResult, MotionSpec } from '../types.ts';
import { evaluateExpression } from './expression-eval.ts';

export function runCheck(
  check: AcceptanceCheck,
  actual: number | string,
  spec: MotionSpec
): CheckResult {
  const { id, assert: assertion } = check;
  const state = assertion.state || 'idle';

  // Resolve expected value (may be an expression)
  let expected = assertion.value;
  if (typeof expected === 'string' && assertion.op !== 'matchesRegex' && assertion.op !== 'changes') {
    try {
      expected = evaluateExpression(
        expected,
        spec.behavior.parameters,
        spec.behavior.derivations
      );
    } catch {
      // If expression eval fails, keep as string
    }
  }

  switch (assertion.op) {
    case 'equals': {
      // Handle transitionDuration comparison: "0s" should match 0
      const passed = actual === expected || String(actual) === String(expected);
      return {
        checkId: id,
        passed,
        expected: String(expected),
        actual: String(actual),
        state,
        message: passed
          ? `equals: ${actual} === ${expected}`
          : `equals: expected ${expected}, got ${actual}`,
      };
    }

    case 'approx': {
      const tolerance = assertion.tolerance ?? 0.01;
      const numActual = typeof actual === 'number' ? actual : parseFloat(String(actual));
      const numExpected = typeof expected === 'number' ? expected : parseFloat(String(expected));
      const diff = Math.abs(numActual - numExpected);
      const passed = diff <= tolerance;
      return {
        checkId: id,
        passed,
        expected: `${numExpected} ±${tolerance}`,
        actual: String(numActual),
        state,
        message: passed
          ? `approx: ${numActual} ≈ ${numExpected} (diff=${diff.toFixed(4)})`
          : `approx: expected ${numExpected} ±${tolerance}, got ${numActual} (diff=${diff.toFixed(4)})`,
      };
    }

    case 'notEquals': {
      const passed = actual !== expected && String(actual) !== String(expected);
      return {
        checkId: id,
        passed,
        expected: `not ${expected}`,
        actual: String(actual),
        state,
        message: passed
          ? `notEquals: ${actual} !== ${expected}`
          : `notEquals: expected not ${expected}, got ${actual}`,
      };
    }

    case 'inRange': {
      const min = assertion.min ?? -Infinity;
      const max = assertion.max ?? Infinity;
      let numActual: number;

      if (typeof actual === 'string') {
        // Handle transitionDuration like "0.12s" -> 120ms
        const match = actual.match(/^([\d.]+)s$/);
        if (match) {
          numActual = parseFloat(match[1]) * 1000;
        } else {
          numActual = parseFloat(actual);
        }
      } else {
        numActual = actual;
      }

      const passed = numActual >= min && numActual <= max;
      return {
        checkId: id,
        passed,
        expected: `[${min}, ${max}]`,
        actual: String(numActual),
        state,
        message: passed
          ? `inRange: ${numActual} in [${min}, ${max}]`
          : `inRange: expected [${min}, ${max}], got ${numActual}`,
      };
    }

    case 'matchesRegex': {
      const regex = assertion.regex;
      if (!regex) {
        return {
          checkId: id,
          passed: false,
          expected: 'regex pattern',
          actual: String(actual),
          state,
          message: 'matchesRegex: no regex pattern provided',
        };
      }

      let passed = new RegExp(regex).test(String(actual));

      // Semantic fallback for transformOrigin: check pixel values against keywords
      if (!passed && check.probe.metric === 'transformOrigin') {
        passed = matchTransformOriginSemantic(String(actual), regex);
      }

      return {
        checkId: id,
        passed,
        expected: `/${regex}/`,
        actual: String(actual),
        state,
        message: passed
          ? `matchesRegex: "${actual}" matches /${regex}/`
          : `matchesRegex: "${actual}" does not match /${regex}/`,
      };
    }

    case 'changes': {
      // This op expects `actual` to be the delta between two measurements
      // When called from the runner, actual should be a string like "changed" or "unchanged"
      const passed = String(actual) === 'changed';
      return {
        checkId: id,
        passed,
        expected: 'changed',
        actual: String(actual),
        state,
        message: passed
          ? 'changes: value changed between measurements'
          : 'changes: value did not change between measurements',
      };
    }

    default:
      return {
        checkId: id,
        passed: false,
        expected: 'unknown',
        actual: String(actual),
        state,
        message: `Unknown assertion op: ${assertion.op}`,
      };
  }
}

function matchTransformOriginSemantic(
  pixelValue: string,
  regex: string
): boolean {
  // Transform origin might be in pixels like "600px 40px"
  // Try to infer keyword from regex
  const wantsLeft = regex.includes('left');
  const wantsRight = regex.includes('right');
  const wantsCenter = regex.includes('center');

  const parts = pixelValue.split(/\s+/);
  if (parts.length < 2) return false;

  const xStr = parts[0];
  // If x is already a keyword, the regex would have matched
  // If x is a pixel value, we can't determine left/right without element dimensions
  // Return false - the regex check is the primary method
  if (xStr === 'left' || xStr === '0px' || xStr === '0') {
    return wantsLeft;
  }
  if (xStr === 'center' || xStr === '50%') {
    return wantsCenter;
  }
  // For pixel values, if the value is very large relative to typical elements,
  // it's likely "right" or "center". We can't determine this without element dimensions.
  return false;
}
