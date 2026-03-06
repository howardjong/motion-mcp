import type { MotionSpec } from '../types.ts';

export function buildPrompt(spec: MotionSpec): string {
  const specJson = JSON.stringify(spec, null, 2);

  const sourceHint = spec.source?.url
    ? `\n## Source Reference\n\nThis spec was extracted from ${spec.source.url}. Your generated HTML should visually approximate that site's design — use similarly sized typography, layout proportions, and spacing. The animation must feel like a faithful, recognizable reproduction of the source, not a generic demo.\n`
    : '';

  return `You are an expert front-end developer. Given the following motion spec JSON, generate a single self-contained HTML file that implements the described animation.

## Motion Spec

\`\`\`json
${specJson}
\`\`\`
${sourceHint}

## Requirements

1. **Output a single, self-contained HTML file.** No external dependencies. All CSS and JS must be inline.
2. **Do NOT wrap the output in markdown fences.** Output raw HTML starting with \`<!DOCTYPE html>\`.
3. **Add \`data-role="<roleName>"\` attributes** on every element that corresponds to a contract role. For example, if the contract has roles "root", "row", "target", use \`data-role="root"\`, \`data-role="row"\`, \`data-role="target"\` on the appropriate elements.
4. **If the spec has multiple rows**, create at least 3 rows so sibling/group effects can be tested.
5. **Implement the state machine exactly as described.** Each state should set the CSS properties specified in \`set\` for each role. Transitions should use the specified duration, easing (cubic-bezier), and property.
6. **For 3D transforms:**
   - Apply \`perspective\` on the perspective root element (not on the target).
   - Use \`transform-origin\` as specified in the style section.
   - Use \`transform-style: preserve-3d\` where specified.
   - Construct transforms using individual functions: \`rotateY(Xdeg) scale(Y) translateY(Zpx)\` etc.
7. **For expression-based values** (like \`"sign * baseAngleDeg"\`), evaluate them using the parameter defaults and derivations to compute concrete CSS values.
8. **Implement reduced motion:** When \`prefers-reduced-motion: reduce\` is active, disable transitions (set duration to 0s) and lock to the specified \`lockState\`.
9. **For pointer tracking states:** Use \`mousemove\` events to continuously update transforms based on pointer position relative to the element.
10. **For groupHover / siblingDeemphasis:** When any row in the list is hovered, dim the non-hovered siblings to the specified opacity.
11. **Visual style:**
    - Dark background: \`#1a1a1a\`
    - Light text: \`#f0f0f0\`
    - Target elements should be at least 300px wide with visible content.
    - Make the demo visually compelling so the animation effect is dramatic and clearly visible.
    - Use bold, large typography (e.g. 4-8vw headings) so 3D transforms and transitions are visually striking.
    - If the spec has \`source.url\`, approximate the visual style of that site (typography scale, layout, spacing) to make the demo look like a faithful reproduction.
    - For list/row specs, use full-width rows with prominent text — not small cards.
12. **For \`:active\` states:** Use CSS \`:active\` pseudo-class or mousedown/mouseup events to trigger the active state.

## Important Notes
- The \`data-role\` attributes are critical for automated testing. Every contract role MUST have a corresponding element with the matching \`data-role\` attribute.
- For \`computedTransformDecompose\` probes, the test harness will read \`getComputedStyle().transform\` and decompose the matrix. Ensure your transforms produce correct matrix values.
- Use CSS transitions (not JS animation loops) for state transitions, except for pointer tracking which should use requestAnimationFrame.

Output ONLY the HTML file content. No explanations, no markdown.`;
}
