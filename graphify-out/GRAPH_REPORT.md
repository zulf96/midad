# Graph Report - midad  (2026-11-30)

## Corpus Check
- 38 files · ~469,304 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 25 file(s) not represented in the graph (top: .woff2 19, (none) 3, .css 2)

## Summary
- 879 nodes · 1962 edges · 33 communities (29 shown, 4 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 58 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- currentTableCtx
- handleInsert
- openDoc
- midad-desktop/scripts/check-release-assets.js
- build.mjs
- qaExec
- toast
- app.js
- io.test.mjs
- handleView
- with
- with
- midad/midad-desktop/main.js
- normalizeDoc
- midad-desktop/main.js
- steps
- updRender
- onCanvasPointerDown
- midad-desktop/package.json
- runFind
- midad/midad-desktop/package.json
- syncEditorChrome
- docxToSections
- spellIssues
- exportDocx
- linux
- linux
- rules
- copyMovable

## God Nodes (most connected - your core abstractions)
1. `toast()` - 97 edges
2. `activeDoc()` - 62 edges
3. `syncBodyFromDom()` - 44 edges
4. `renderEditor()` - 33 edges
5. `currentTableCtx()` - 23 edges
6. `commitUndo()` - 22 edges
7. `updateToolbarState()` - 21 edges
8. `afterTableChange()` - 21 edges
9. `markUndoState()` - 20 edges
10. `ensureBodySelection()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `importDocx()` --calls--> `normalizeDoc()`  [EXTRACTED]
  src/io/docx.js → src/core/model.js

## Import Cycles
- None detected.

## Communities (33 total, 4 thin omitted)

### Community 0 - "currentTableCtx"
Cohesion: 0.15
Nodes (37): afterTableChange(), cellAtPosition(), currentTableCtx(), evaluateTableFormula(), focusCellStart(), formulaValues(), getTableGrid(), markTableEdit() (+29 more)

### Community 1 - "handleInsert"
Cohesion: 0.10
Nodes (21): fillRefTargets(), gridToTableHtml(), handleInsert(), openEquationDialog(), openImageDialog(), openNoteDialog(), openProblemDialog(), openQaDialog() (+13 more)

### Community 2 - "openDoc"
Cohesion: 0.18
Nodes (16): askConfirm(), closeSidebar(), docCardHtml(), docxTitleFromZip(), emptyLibraryHtml(), handleDocxImport(), hidePasteChip(), init() (+8 more)

### Community 3 - "midad-desktop/scripts/check-release-assets.js"
Cohesion: 0.12
Nodes (18): checkDir(), checkTag(), fs, ghName(), head(), log(), parseYml(), path (+10 more)

### Community 4 - "build.mjs"
Cohesion: 0.24
Nodes (8): collect(), css, faces, html, js, ranges, read(), template

### Community 5 - "qaExec"
Cohesion: 0.60
Nodes (5): qaApplyListStyle(), qaCurrentList(), qaExec(), qaSyncToolbar(), qaTargetField()

### Community 15 - "toast"
Cohesion: 0.06
Nodes (109): activeDoc(), addBlankPage(), addComment(), addSection(), appendNoteItem(), applyAutoCorrect(), applyBlockClass(), applyBorderClass() (+101 more)

### Community 18 - "app.js"
Cohesion: 0.04
Nodes (35): buildOverflowChunks(), caretBlockList(), closeArabicMore(), closeTableMore(), disarmPainter(), fmtTime(), fontStackFor(), fragmentFromText() (+27 more)

### Community 21 - "io.test.mjs"
Cohesion: 0.06
Nodes (33): DOC_TYPES, newId(), normalizeComments(), normalizeDoc(), normalizeRevisions(), sanitizeHtml(), createState(), docxToSections() (+25 more)

### Community 22 - "handleView"
Cohesion: 0.13
Nodes (16): applyCustomMargins(), applyMargins(), applyPageSize(), applyZoom(), handleView(), marginsMmOf(), padString(), pageDims() (+8 more)

### Community 23 - "with"
Cohesion: 0.05
Nodes (46): name, runs-on, steps, strategy, GITHUB_TOKEN, artifact, command, files (+38 more)

### Community 24 - "with"
Cohesion: 0.05
Nodes (46): name, runs-on, steps, strategy, GITHUB_TOKEN, artifact, command, files (+38 more)

### Community 25 - "midad/midad-desktop/main.js"
Cohesion: 0.14
Nodes (28): { app, BrowserWindow, Menu, dialog, session, shell, ipcMain }, appIconPath(), autoUpdateSupported(), backupsDir(), beginDownload(), buildMenu(), checkForUpdatesManually(), createWindow() (+20 more)

### Community 26 - "normalizeDoc"
Cohesion: 0.08
Nodes (40): backCoverHtml(), backFeaturesHtml(), backFootMeta(), blankSectionHtml(), coverClassOk(), coverElTools(), coverHtml(), footAuthorHtml() (+32 more)

### Community 27 - "midad-desktop/main.js"
Cohesion: 0.10
Nodes (30): { app, BrowserWindow, Menu, dialog, session, shell, ipcMain }, appIconPath(), autoUpdateSupported(), backupsDir(), beginDownload(), buildMenu(), checkForUpdatesManually(), createWindow() (+22 more)

### Community 28 - "steps"
Cohesion: 0.08
Nodes (30): env, name, runs-on, steps, ANDROID_HOME, ANDROID_SDK_ROOT, GH_TOKEN, jobs (+22 more)

### Community 29 - "updRender"
Cohesion: 0.15
Nodes (26): handleUpdateCancelled(), handleUpdateError(), handleUpdateFound(), handleUpdateReady(), handleUpdateResult(), hideUpdateBanner(), openUpdateCenter(), setUpdState() (+18 more)

### Community 30 - "onCanvasPointerDown"
Cohesion: 0.16
Nodes (21): applyHeight(), applySize(), applyWidth(), bodyWidth(), cycleLayer(), deselectAll(), elementOf(), heightOf() (+13 more)

### Community 32 - "midad-desktop/package.json"
Cohesion: 0.07
Nodes (32): author, email, name, dependencies, electron-updater@^6.3.9, description, devDependencies, electron@^33.0.0 (+24 more)

### Community 33 - "runFind"
Cohesion: 0.12
Nodes (23): blockFromNode(), blockTextMap(), buildFindRegExp(), clearFind(), closeFind(), collectFindRanges(), escapeRegExp(), findOptions() (+15 more)

### Community 34 - "midad/midad-desktop/package.json"
Cohesion: 0.07
Nodes (32): author, email, name, dependencies, electron-updater@^6.3.9, description, devDependencies, electron@^33.0.0 (+24 more)

### Community 35 - "syncEditorChrome"
Cohesion: 0.16
Nodes (15): applyAdvancedPage(), brandVisible(), isValidFontValue(), liveWatermark(), loadSystemFonts(), normalizeWatermark(), populateFontOptions(), renderCoverElementsToggles() (+7 more)

### Community 38 - "docxToSections"
Cohesion: 0.26
Nodes (14): bytesToDataUrl(), docxFlag(), docxImage(), docxInline(), docxKid(), docxKids(), docxParagraph(), docxPlain() (+6 more)

### Community 39 - "spellIssues"
Cohesion: 0.28
Nodes (9): editDistance(), htmlToWords(), collect(), isKnownArabic(), normAr(), runGrammarCheck(), spellIssues(), spellSuggestions() (+1 more)

### Community 40 - "exportDocx"
Cohesion: 0.15
Nodes (17): bodyToWml(), collectImages(), createZip(), docxContentTypes(), docxCoreProps(), docxDocument(), docxDocumentRels(), docxRels() (+9 more)

### Community 41 - "linux"
Cohesion: 0.06
Nodes (36): build, appId, directories, files, linux, nsis, productName, publish (+28 more)

### Community 43 - "linux"
Cohesion: 0.06
Nodes (35): build, appId, directories, files, linux, nsis, productName, publish (+27 more)

### Community 48 - "rules"
Cohesion: 0.29
Nodes (6): extends, rules, no-inline-style, prefer-native-element, void-style, html-validate:recommended

### Community 52 - "copyMovable"
Cohesion: 0.21
Nodes (8): cloneMovableHtml(), copyMovable(), hideQuickBar(), movableKindLabel(), positionFormatPopover(), renderFormatPopover(), showPasteChip(), toggleFormatPopover()

## Knowledge Gaps
- **1 isolated node(s):** `html-validate:recommended`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 260 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `toast()` connect `toast` to `currentTableCtx`, `runFind`, `openDoc`, `handleInsert`, `qaExec`, `exportDocx`, `app.js`, `copyMovable`, `handleView`, `normalizeDoc`, `updRender`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `syncBodyFromDom()` (e.g. with `app.js` and `applyBorderClass()`) actually correct?**
  _`syncBodyFromDom()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `html-validate:recommended` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `handleInsert` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Why does `build` connect `linux` to `midad-desktop/package.json`?**
  _High betweenness centrality (0.004) - this node is a cross-community bridge._
- **Should `midad-desktop/scripts/check-release-assets.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11692307692307692 - nodes in this community are weakly interconnected._
- **Why does `build` connect `linux` to `midad/midad-desktop/package.json`?**
  _High betweenness centrality (0.004) - this node is a cross-community bridge._