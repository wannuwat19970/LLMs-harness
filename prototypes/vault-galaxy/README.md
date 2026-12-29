# Vault Galaxy

3D WebGL galaxy visualization of a markdown knowledge vault (`~/.dsh/vault/` structure). Each markdown note is rendered as a star whose size and luminosity scale with link degree (`log(1 + degree)`), tinted by vault region and stellar age. Built with Three.js `0.187` and bundled as a standalone classic script so it runs completely offline — including directly via `file://` double-click.

## Opening

- **Double-click / `file://`**: Open `prototypes/vault-galaxy/index.html` directly in Chrome or any modern WebGL browser. No web server, CDN, or build step is required.
- **Via local server (optional)**:
  ```bash
  npx serve prototypes/vault-galaxy
  ```

### URL Parameters

| Parameter | Effect |
|---|---|
| `?src=<url>` | Fetch graph JSON from `<url>` on load and poll every 10 seconds, animating added/removed stars while keeping existing coordinates stable. Without `?src=`, `vault-data.js` is re-injected every 10 seconds via cache-busting `<script>` (works over `file://`). |
| `?select=<id>` | Immediately focus and open the preview panel for `<id>` (e.g. `?select=Core/Shogun.md`). |
| `?screensaver=1` | Start directly in screensaver mode (random star tour + camera drift + hidden HUD). |
| `?idle=<minutes>` | Override auto-screensaver idle timeout in minutes (`0` disables auto-screensaver; default `5`). |

## Controls & Shortcuts

- **Orbit / Pan / Zoom**: Left-drag to rotate, right-drag (or Shift+drag) to pan, scroll/pinch to zoom.
- **Hover**: Show star metadata tooltip and highlight connected neighbors.
- **Click star**: Smoothly fly to the star and open the markdown excerpt & clickable neighbor list panel.
- **Search (`/`)**: Fuzzy search across star titles, `#tags`, and paths; `Up`/`Down` + `Enter` flies to selection.
- **Folder Legend**: Click `Core`, `Atlas`, `Notes`, `Projects`, or `Daily` to toggle regions smoothly.
- **Tag Links (`T`)**: Toggle faint violet constellation lines connecting notes that share tags (off by default).
- **Reset (`R`)**: Reset camera to galactic overview.
- **Screensaver (`S`)**: Enter fullscreen burn-in-safe screensaver mode (or auto-activates after idle timeout). Exits on any mouse movement, click, scroll, touch, or keypress.
- **`Esc`**: Close search dropdown, close preview panel, or exit screensaver.

## Rebuilding

The prebuilt IIFE bundle is committed at `dist/galaxy.bundle.js`. If you edit files in `src/`:

```bash
./prototypes/vault-galaxy/build.sh
```

To regenerate the deterministic ~300-node placeholder dataset (`vault-data.js`):

```bash
node prototypes/vault-galaxy/scripts/gen-placeholder.mjs
```

## Data Contract

Any backend or exporter plugs in using the following JSON shape:

```json
{
  "generated": "2026-12-07T12:00:00+07:00",
  "nodes": [
    {
      "id": "Notes/2026-12-01_10-30_kv-cache.md",
      "folder": "Notes",
      "project": null,
      "title": "kv-cache",
      "tags": ["llm", "perf"],
      "created": "2026-12-01T10:30:00+07:00",
      "modified": "2026-12-03T18:15:00+07:00",
      "excerpt": "first ~400 chars of markdown"
    }
  ],
  "links": [
    { "source": "Core/Home.md", "target": "Atlas/LLMs-Harness-Manual.md" }
  ]
}
```

- `folder`: `"Core" | "Atlas" | "Notes" | "Projects" | "Daily"`
- `project`: project directory slug when `folder === "Projects"`, otherwise `null`
- Star degree (link count) and tag-constellation edges are computed client-side.

### Plugging In a Backend

1. **Static / Local Vault Watcher (`file://` friendly)**: Periodically overwrite `vault-data.js` atomically with `window.VAULT_DATA = <JSON>;`. The page automatically re-evaluates `vault-data.js` every 10 seconds and animates newly added/removed stars in place.
2. **HTTP Endpoint**: Serve the JSON contract from an endpoint (e.g. `/api/vault/graph`) and open `index.html?src=/api/vault/graph` (or full URL with CORS enabled).
