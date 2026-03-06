# Interactive Preview Gallery

A zero-dependency HTTP server that serves generated eval HTML files in an interactive gallery, letting you hover, click, and move your pointer over live animations.

## Usage

```bash
# Run the eval first to generate HTML files
npm run eval:smoke   # single spec
npm run eval          # all specs

# Launch the interactive preview
npm run preview
# -> Opens http://localhost:3456 in your browser
```

## CLI Options

```
npm run preview -- [options]

  --port     Server port (default: 3456)
  --output   Output directory (default: ./output)
  --open     Auto-open browser (default: true)
```

## How It Works

The preview server uses Node's built-in `http` module (no added dependencies) to serve:

| Route | Description |
|-------|-------------|
| `GET /` | Gallery page with sidebar navigation and iframe preview |
| `GET /api/results` | Eval results from `results.json` |
| `GET /generations/*` | Generated HTML files for iframe embedding |

## Gallery Features

- **Sidebar** lists all evaluated specs with pass/fail indicators (green/yellow/red dots)
- **Iframe preview** renders the selected generation at full size with working interactions
- **Attempt tabs** switch between attempts at different temperatures
- **Check results table** shows pass/fail for each acceptance check
- **Interaction hints** fade in based on spec type (hover, click, pointer move, focus)
- **Open Full Size** button opens the generation in a new tab

## Why a Server?

Browser security blocks iframes from loading `file://` URLs from other `file://` pages. The HTTP server solves this by serving both the gallery and generation files from `localhost`.
