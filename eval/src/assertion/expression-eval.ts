import type { ParameterDef } from '../types.ts';

export function evaluateExpression(
  expr: string,
  parameters: Record<string, ParameterDef>,
  derivations?: Record<string, string>
): number {
  // Build scope from parameter defaults
  const scope: Record<string, unknown> = {};
  for (const [name, param] of Object.entries(parameters)) {
    scope[name] = param.default;
  }

  // Evaluate derivations in declaration order
  if (derivations) {
    for (const [name, derivExpr] of Object.entries(derivations)) {
      scope[name] = evalInScope(derivExpr, scope);
    }
  }

  // Evaluate the target expression
  const result = evalInScope(expr, scope);
  if (typeof result !== 'number') {
    throw new Error(`Expression "${expr}" did not evaluate to a number: ${result}`);
  }
  return result;
}

function evalInScope(expr: string, scope: Record<string, unknown>): unknown {
  const keys = Object.keys(scope);
  const values = Object.values(scope);
  // Add helper functions
  keys.push('clamp');
  values.push((val: number, min: number, max: number) => Math.min(Math.max(val, min), max));

  const fn = new Function(...keys, `return (${expr});`);
  return fn(...values);
}
