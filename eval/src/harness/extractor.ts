import type { Page } from 'playwright';
import type { ProbeDef } from '../types.ts';

export async function extractProbeValue(
  page: Page,
  probe: ProbeDef,
  elementIndex = 0
): Promise<number | string> {
  const { role, metric, method } = probe;

  if (method === 'computedStyle') {
    return extractComputedStyle(page, role, metric, elementIndex);
  }

  if (method === 'computedTransformDecompose') {
    return extractTransformDecompose(page, role, metric, elementIndex);
  }

  throw new Error(`Unsupported probe method: ${method}`);
}

async function extractComputedStyle(
  page: Page,
  role: string,
  metric: string,
  elementIndex: number
): Promise<number | string> {
  return page.evaluate(
    ({ role, metric, elementIndex }) => {
      const elements = document.querySelectorAll(`[data-role="${role}"]`);
      const el = elements[elementIndex];
      if (!el) throw new Error(`No element with data-role="${role}" at index ${elementIndex}`);

      const style = getComputedStyle(el as HTMLElement);

      switch (metric) {
        case 'opacity':
          return parseFloat(style.opacity);
        case 'perspective.valuePx': {
          const val = style.perspective;
          if (val === 'none') return 0;
          return parseFloat(val);
        }
        case 'transformOrigin':
          return style.transformOrigin;
        case 'transitionDuration':
          return style.transitionDuration;
        default:
          return style.getPropertyValue(metric);
      }
    },
    { role, metric, elementIndex }
  );
}

async function extractTransformDecompose(
  page: Page,
  role: string,
  metric: string,
  elementIndex: number
): Promise<number> {
  return page.evaluate(
    ({ role, metric, elementIndex }) => {
      const elements = document.querySelectorAll(`[data-role="${role}"]`);
      const el = elements[elementIndex];
      if (!el) throw new Error(`No element with data-role="${role}" at index ${elementIndex}`);

      const style = getComputedStyle(el as HTMLElement);
      const transform = style.transform;

      if (transform === 'none') {
        // Identity matrix - return 0 for rotations, 1 for scale, 0 for translations
        switch (metric) {
          case 'transform.scale':
          case 'transform.scaleX':
          case 'transform.scaleY':
            return 1;
          default:
            return 0;
        }
      }

      // Parse matrix or matrix3d
      const matrixMatch = transform.match(/matrix3d\((.+)\)/);
      const matrix2dMatch = transform.match(/matrix\((.+)\)/);

      let m: number[];
      if (matrixMatch) {
        m = matrixMatch[1].split(',').map((v) => parseFloat(v.trim()));
      } else if (matrix2dMatch) {
        // Convert 2D matrix(a,b,c,d,tx,ty) to 4x4
        const [a, b, c, d, tx, ty] = matrix2dMatch[1].split(',').map((v) => parseFloat(v.trim()));
        m = [a, b, 0, 0, c, d, 0, 0, 0, 0, 1, 0, tx, ty, 0, 1];
      } else {
        throw new Error(`Cannot parse transform: ${transform}`);
      }

      switch (metric) {
        case 'transform.rotateYDeg': {
          // rotateY from matrix3d: atan2(m[8], m[10])
          const radians = Math.atan2(m[8], m[10]);
          return radians * (180 / Math.PI);
        }
        case 'transform.rotateXDeg': {
          // rotateX from matrix3d: atan2(-m[9], m[10])
          // For a pure rotateX: m[5]=cos, m[6]=sin, m[9]=-sin, m[10]=cos
          const radians = Math.atan2(-m[9], m[10]);
          return radians * (180 / Math.PI);
        }
        case 'transform.rotateZDeg': {
          // rotateZ: atan2(m[1], m[0])
          const radians = Math.atan2(m[1], m[0]);
          return radians * (180 / Math.PI);
        }
        case 'transform.scale': {
          // Scale from first column length
          return Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]);
        }
        case 'transform.scaleX': {
          return Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]);
        }
        case 'transform.scaleY': {
          return Math.sqrt(m[4] * m[4] + m[5] * m[5] + m[6] * m[6]);
        }
        case 'transform.translateXPx':
          return m[12];
        case 'transform.translateYPx':
          return m[13];
        case 'transform.translateZPx':
          return m[14];
        default:
          throw new Error(`Unknown transform metric: ${metric}`);
      }
    },
    { role, metric, elementIndex }
  );
}
