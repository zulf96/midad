Dr. Unslopovich's follow-up
Verdict: The bars stopped covering the page once the tool panel became optional and the chrome got shorter.
Scope: library and editor, running app, one narrow desktop viewport, light and dark.

Task path 3 -> 3: authoring controls remain reachable; the tool panel opens only when asked.
Truth 4 -> 4: unchanged.
Native fit 3~ -> 3~: real controls, logical focus order not fully retested.
States 3~ -> 3~: light and dark verified; 200% zoom not checked.
Access 3~ -> 3~: icon-only toggle has aria-label and pressed state.
Specificity 2 -> 2: Organic palette survives; no new template look.

Changes:
- Header 56 -> 44px, menu 32 -> 28px, format bar 38 -> 32px (104px total instead of 126).
- Tool sidebar hidden by default, exposed by a labeled toggle button; state persisted in localStorage.
- Editor body no longer reserves 230px; page width grew 427 -> 650px at 708px viewport.
- Library page starts below the header (18 -> 62px).

Checks: node --test tests/ 30/30, node verify.mjs TOTAL_FAIL=0, unslop detector 0 findings on styles/src/template. 375/768/1280/1920 and 200% zoom not checked. Performance not profiled.
