# Motion MCP - Project Context

## What This Project Is

An eval pipeline that tests whether LLMs can generate working CSS/JS animations from declarative motion spec JSON files. The pipeline: prompts an LLM with a spec → renders the generated HTML in a headless browser → extracts computed CSS values → asserts against acceptance checks → produces a visual report + interactive preview gallery.

## Project Structure

```
motion-mcp/
├── motion-specs/           # Motion spec dataset
│   ├── specs/              # 8 JSON spec files (fadeHover, pressFeedback, tilts, vanholtz)
│   ├── schemas/            # JSON schema for motion specs
│   ├── collections/        # Spec collections/packs
│   └── tokens/             # Design tokens
├── eval/                   # Eval pipeline (TypeScript, runs with tsx)
│   ├── src/
│   │   ├── cli.ts          # Main eval CLI entry point
│   │   ├── runner.ts       # Orchestrates: load specs → LLM → render → assert → score
│   │   ├── types.ts        # All TypeScript types (MotionSpec, EvalConfig, results types)
│   │   ├── prompt/
│   │   │   └── template.ts # Builds LLM prompt from spec JSON
│   │   ├── llm/
│   │   │   └── client.ts   # OpenAI API client (model: gpt-5.3-codex)
│   │   ├── harness/
│   │   │   ├── renderer.ts     # Launches Playwright, loads generated HTML
│   │   │   ├── state-driver.ts # Drives states (hover, focus, active, pointer)
│   │   │   ├── extractor.ts    # Extracts computed CSS values from page
│   │   │   ├── screenshot.ts   # Captures state screenshots
│   │   │   └── reduced-motion.ts
│   │   ├── assertion/
│   │   │   ├── engine.ts       # Runs checks (equals, approx, inRange, matchesRegex, changes)
│   │   │   └── expression-eval.ts
│   │   ├── scoring/
│   │   │   └── scorer.ts   # Scoring: per-attempt, per-spec (best/avg/pass@k), overall
│   │   ├── report/
│   │   │   └── generator.ts # Static HTML report with inline screenshots (npm run eval)
│   │   └── preview/
│   │       ├── cli.ts      # Preview CLI entry point
│   │       ├── server.ts   # Zero-dep HTTP server serving gallery + generations
│   │       └── gallery.ts  # Interactive gallery HTML (sidebar, iframe, check results)
│   ├── package.json
│   └── output/             # Generated artifacts (gitignored)
│       ├── generations/    # Generated HTML files
│       ├── screenshots/    # State screenshots (PNG)
│       └── reports/        # results.json + HTML reports
```

## Key Commands

```bash
cd eval

npm run eval:smoke          # Quick test: fadeHover only, k=1
npm run eval                # Full eval: all 8 specs, k=3, model=gpt-5.3-codex
npm run preview             # Interactive preview gallery at http://localhost:3456
npm run preview -- --port=8080 --open=false   # Custom port, no auto-open
```

## Tech Stack

- **TypeScript** with `tsx` (no build step)
- **Playwright** for headless browser rendering + state driving
- **OpenAI SDK** for LLM calls (gpt-5.3-codex)
- **Node built-in `http`** for preview server (zero added deps for preview)
- **dotenv** for API key management

## Spec Difficulty Ladder

| Difficulty | Spec | What It Tests |
|---|---|---|
| 1 | `primitive.fadeHover` | Opacity 0.9→1.0 on hover/focus |
| 2 | `primitive.pressFeedback` | Scale + translateY on :active |
| 3 | `primitive.tiltRevealEdge` | 3D rotateX/Y on hover, perspective |
| 4 | `primitive.tiltRevealEdgeSpotlight` | Group hover + sibling de-emphasis |
| 5 | `primitive.tiltSnapActive` | 3D tilt snap on mousedown |
| 6 | `primitive.tiltCounterTiltChild` | Parent tilt + counter-rotating child |
| 7 | `site.vanholtz.projectRowTilt3D` | Real site reproduction (vanholtz.co) |
| 8 | `primitive.tiltParallaxPointer` | Continuous pointer-tracking tilt |

## How the Eval Pipeline Works

1. `runner.ts` loads specs from `motion-specs/specs/*.json`
2. For each spec, runs `k` attempts at different temperatures `[0, 0.3, 0.7]`
3. `prompt/template.ts` builds the prompt (spec JSON + requirements + visual style hints)
4. `llm/client.ts` calls the LLM, extracts raw HTML from response
5. `harness/renderer.ts` opens the HTML in Playwright
6. `harness/state-driver.ts` drives to each state (idle, hover, active, focus, pointerMove)
7. `harness/extractor.ts` reads computed CSS values (opacity, transform matrix decomposition, etc.)
8. `assertion/engine.ts` runs each acceptance check (equals, approx, inRange, matchesRegex, changes)
9. `scoring/scorer.ts` computes scores (per-attempt, per-spec best/avg/pass@k, overall)
10. Results saved to `output/reports/results.json`, HTML report generated

## How the Preview Gallery Works

- `preview/server.ts` — HTTP server with 3 routes: `/` (gallery), `/api/results` (JSON), `/generations/*` (HTML files)
- `preview/gallery.ts` — Inline HTML/CSS/JS gallery page
  - Left sidebar with spec list (green/yellow/red dots for pass status)
  - Main area: iframe at 100% width/height for live interaction
  - Attempt tabs for switching between temperatures
  - Check results table below iframe
  - Interaction hints derived from spec ID (hover → "Try hovering", tilt/pointer → "Try moving your pointer")
- Path traversal protection on `/generations/*` route
- Auto-opens browser on macOS

## Important Implementation Details

- Generated HTML files use `data-role="roleName"` attributes for automated testing
- State driving uses real Playwright mouse/keyboard events (hover, click, focus, mousemove)
- The iframe in the preview gallery uses 100% width/height (NOT CSS `transform: scale()` which breaks pointer events)
- Prompt template adds a "Source Reference" section when `spec.source.url` exists, telling the LLM to approximate the source site's visual design
- All generated HTML uses dark theme (#1a1a1a background) for visual consistency
- The `output/` directory is gitignored — must run eval to populate

## Latest Eval Results (2026-03-06)

- Overall Score: 88.9%
- pass@k: 75.0%
- Model: gpt-5.3-codex, k=3
- All primitive specs pass at 100% except tiltRevealEdge (60%) and tiltParallaxPointer (50-100% variable)
- vanholtz spec scores 60% (3/5 checks) — misses on some transform origin / reduced motion checks
