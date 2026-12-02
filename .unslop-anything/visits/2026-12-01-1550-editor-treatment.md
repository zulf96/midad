Dr. Unslopovich's treatment note
Scope: library and editor screens.
Direction: أدق، أهدأ، أكثر ثباتاً — without changing the Organic brand.

Task path 2 -> 3: The two headers no longer overlap, menus open, and the 67 tools live in one scrollable sidebar.
Truth 4 -> 4: Nothing invented; save status text remains real.
Native fit 2~ -> 3~: Real controls, visible colors, no blur; viewport sizes other than the running one not checked.
States 2~ -> 3~: Existing save/saving states remain, no pulsing decoration; full state matrix still not exercised.
Access 2~ -> 3~: Icon-only controls keep aria-labels; contrast unchanged in light/dark; 200% zoom not checked.
Specificity 1 -> 2: Purple/rose gradients, decorative dots, hover lifts, glow shadows and glass blur removed; the Organic palette now carries the screen.

Changed
- styles/app.css: flat Organic table headers, no hover translate, no infinite pulse, no decorative dots, no glow shadows, no blur surfaces.
- styles/simple.css: tool sidebar is 230px with all groups and tools, menus do not clip their dropdowns.
- styles/unslop.css: a small compatibility layer; the same fixes now also live in app.css.

Detector: 18 findings -> 0 on `styles src template.html` with `--platform web`.
Build: node build.mjs, node --test tests/ (30/30), node verify.mjs (TOTAL_FAIL=0).

Self-check: not a generic template — the identity is still the sand/clay/moss palette and Cairo/Amiri; containers and colors decreased; the primary authoring controls stay in place. Fresh-context reviewer not available. 375/768/1280/1920 and 200% zoom not checked; performance not profiled.
