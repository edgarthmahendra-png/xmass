# The Little Christmas Corner — by Crew Fiveeth

An interactive 3D miniature Christmas village where visitors hang wishes on a tree and post letters to Santa.
Plain HTML + CSS + JavaScript, Three.js for the 3D, Supabase for storage and moderation. No build step.

## What's in it
- **3D village (Three.js):** diorama on a wooden plinth with burgundy velvet; snow-laden Christmas tree with twinkling lights, garland, baubles and presents; log cabin with glowing windows, icicles and chimney smoke; red mailbox with a "Letters to Santa" sign; snowman, lamp posts, stepping stones, mini forest, starry sky and falling snow.
- **Camera:** drag to rotate 360°, scroll/pinch to zoom, intro fly-in, auto-spin that pauses while you interact, and one-tap tours (Village · Tree · Cabin · Mailbox).
- **Wishes live on the tree:** every approved wish becomes a glowing ornament — in 3D (tap it to read) and on the illustrated Wishing Tree panel (also the fallback if WebGL is unavailable). Positions come from the wish id, so ornaments never jump around.
- **Clickable world:** tree → Wishing Tree section, mailbox → Letters section, cabin → camera tour. Floating "Make a wish" / "Letters to Santa" pins are real links (keyboard accessible).
- **Wishing Tree & Letters to Santa:** name or anonymous, live updates (Supabase Realtime), "show more", and a reader dialog for full letters.
- **Moderation:** everything is `pending` until you approve it. Only `approved` rows are public (row-level security).
- **Spam care:** hidden honeypot field, 45 s per-form cooldown, server-side trigger that forces `pending` and strips names from anonymous posts.
- **Performance:** capped pixel ratio, lighter geometry/shadows/snow on phones, instanced meshes, rendering pauses when the village is off-screen or the tab is hidden, automatic downgrade on slow GPUs, reduced-motion support, no image downloads (all textures are procedural).

## Files
| File | Purpose |
|---|---|
| `index.html` | Page structure, import map (Three.js version is pinned here) |
| `style.css` | All styling, organised in numbered sections |
| `scene.js` | Renderer, camera, lights, controls, picking, wish ornaments, render loop |
| `scene-models.js` | Builders for every 3D object (tree, cabin, mailbox, props, snow, textures) |
| `app.js` | Supabase, forms, SVG wishing tree, reader dialog, page UI |
| `config.js` | Your Supabase URL + anon key |
| `supabase-setup.sql` | Tables, RLS policies, triggers, indexes, moderation snippets |
| `vercel.json`, `.gitignore`, `favicon.svg` | Deployment / repo housekeeping |

`app.js` and `scene.js` only talk through DOM events (`fiveeth:wishes`, `fiveeth:focus`, `fiveeth:open-wish`), so either can be changed independently.

## Run locally
ES modules don't work from `file://`. Serve the folder, e.g. VS Code **Live Server**, or `npx serve .`
With no Supabase keys the site runs in **preview mode** with clearly labelled sample wishes and letters.

## Connect Supabase
1. Create a project at supabase.com.
2. SQL Editor → paste and run `supabase-setup.sql` (safe to re-run; it also upgrades an existing v1 database).
3. Project Settings → API: copy the **Project URL** and the **anon / public** key into `config.js`. Never put the `service_role` key in frontend code.

### Moderating
Table Editor → open `christmas_wishes` / `christmas_letters`, read the `pending` rows and change `status` to `approved` or `rejected`. Or use the snippets at the bottom of the SQL file. Approved items appear on the tree live.

## Deploy
Push to GitHub, import the repo in Vercel (framework: *Other*, no build command, output directory = repo root). Visitors need an internet connection for the CDN libraries (Three.js and supabase-js, both version-pinned).

## Tuning
- Camera views: `VIEWS` at the top of `scene.js`.
- Positions of the tree/cabin/mailbox: the `*_AT` constants in `scene.js`.
- Colours/materials: `createMaterials()` in `scene-models.js`.
- Snow amount: `snowCount` in `scene.js`. Phones use the lite tier automatically (`q = 0`).
- Max wishes on the tree: 40 (`LIMITS` in `app.js`, `slice(0, 40)` in `scene.js`).
