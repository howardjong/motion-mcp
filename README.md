# Motion MCP

Motion spec dataset and eval pipeline for testing LLM animation code generation.

## Structure

- `motion-specs/` — 8 motion spec JSON files defining CSS/JS animations (3D tilts, opacity fades, press feedback, pointer tracking)
- `eval/` — Eval pipeline: prompt LLM with spec, render generated HTML in headless browser, extract computed CSS values, assert against acceptance checks, produce visual HTML report

## Specs

| Spec ID | Type | Difficulty |
|---|---|---|
| `primitive.fadeHover` | Opacity fade on hover/focus | 1 |
| `primitive.pressFeedback` | Scale + translate on press | 2 |
| `primitive.tiltRevealEdge` | 3D tilt reveal from edge | 3 |
| `primitive.tiltRevealEdgeSpotlight` | Sibling de-emphasis on group hover | 4 |
| `primitive.tiltSnapActive` | 3D tilt snap on active/press | 5 |
| `primitive.tiltCounterTiltChild` | Counter-tilt child for readability | 6 |
| `site.vanholtz.projectRowTilt3D` | Vanholtz.co exact replica | 7 |
| `primitive.tiltParallaxPointer` | Continuous pointer-tracking tilt | 8 |
