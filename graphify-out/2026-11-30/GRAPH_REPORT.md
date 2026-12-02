# Graph Report - midad  (2026-11-30)

## Corpus Check
- 36 files · ~468,677 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 25 file(s) not represented in the graph (top: .woff2 19, (none) 3, .css 2)

## Summary
- 1339 nodes · 3387 edges · 61 communities (57 shown, 4 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 103 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- midad-desktop/package.json
- midad/midad-desktop/main.js
- normalizeDoc
- midad-desktop/main.js
- release
- release
- midad-desktop/scripts/check-release-assets.js
- nsis
- with
- with
- nsis
- linux
- linux
- scripts
- scripts
- toast
- bodyFromNode
- qaExec
- app.js
- renderReview
- createZip
- io.test.mjs
- activeDoc
- with
- with
- midad/midad-desktop/main.js
- normalizeDoc
- midad-desktop/main.js
- steps
- updRender
- onCanvasPointerDown
- backCoverHtml
- midad-desktop/package.json
- runFind
- midad/midad-desktop/package.json
- syncEditorChrome
- scripts
- scripts
- docxToSections
- spellIssues
- exportDocx
- build
- nsis
- build
- nsis
- insertHtml
- linux
- linux
- rules
- renderReview
- desktop
- desktop
- hideQuickBar
- placeCaretInBody
- readDocxZip
- openQaDialog
- author

## God Nodes (most connected - your core abstractions)
1. `toast()` - 97 edges
2. `toast()` - 96 edges
3. `activeDoc()` - 62 edges
4. `activeDoc()` - 61 edges
5. `syncBodyFromDom()` - 44 edges
6. `syncBodyFromDom()` - 43 edges
7. `renderEditor()` - 33 edges
8. `renderEditor()` - 32 edges
9. `currentTableCtx()` - 23 edges
10. `currentTableCtx()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `importDocx()` --calls--> `normalizeDoc()`  [EXTRACTED]
  src/io/docx.js → src/core/model.js

## Import Cycles
- None detected.

## Communities (61 total, 4 thin omitted)

### Community 0 - "midad-desktop/package.json"
Cohesion: 0.09
Nodes (48): activeDoc(), addBlankPage(), addSection(), applyCustomMargins(), applyMargins(), applyPageSize(), applySplitChunks(), applyUndoSnapshot() (+40 more)

### Community 1 - "midad/midad-desktop/main.js"
Cohesion: 0.15
Nodes (43): addComment(), applyAutoCorrect(), applyBlockClass(), applyBorderClass(), applyFontSizeToSelection(), applyInlineClass(), applyInlineStyle(), applyPainterFormat() (+35 more)

### Community 2 - "normalizeDoc"
Cohesion: 0.08
Nodes (41): askConfirm(), closeSidebar(), coverClassOk(), docCardHtml(), docxTitleFromZip(), duplicateDoc(), emptyLibraryHtml(), handleDocxImport() (+33 more)

### Community 3 - "midad-desktop/main.js"
Cohesion: 0.07
Nodes (46): { app, BrowserWindow, Menu, dialog, session, shell, ipcMain }, appIconPath(), autoUpdateSupported(), backupsDir(), beginDownload(), buildMenu(), checkForUpdatesManually(), createWindow() (+38 more)

### Community 4 - "release"
Cohesion: 0.14
Nodes (39): afterTableChange(), cellAtPosition(), closeTableMore(), currentTableCtx(), evaluateTableFormula(), focusCellStart(), formulaValues(), getTableGrid() (+31 more)

### Community 5 - "release"
Cohesion: 0.06
Nodes (16): closeArabicMore(), disarmPainter(), getTableContext(), hideUpdatePrompt(), isArabicLetter(), openArabicMore(), openCharSpacingDialog(), openParaSpacingDialog() (+8 more)

### Community 6 - "midad-desktop/scripts/check-release-assets.js"
Cohesion: 0.15
Nodes (26): handleUpdateCancelled(), handleUpdateError(), handleUpdateFound(), handleUpdateReady(), handleUpdateResult(), hideUpdateBanner(), openUpdateCenter(), setUpdState() (+18 more)

### Community 7 - "nsis"
Cohesion: 0.10
Nodes (32): applyHeight(), applySize(), applyWidth(), barButtonsHtml(), bodyWidth(), cloneMovableHtml(), commitSize(), copyMovable() (+24 more)

### Community 8 - "with"
Cohesion: 0.15
Nodes (13): fillRefTargets(), handleInsert(), openEquationDialog(), openImageDialog(), openNoteDialog(), openProblemDialog(), openReferenceDialog(), openShapeDialog() (+5 more)

### Community 9 - "with"
Cohesion: 0.12
Nodes (21): bodyToWml(), collectImages(), docxContentTypes(), docxCoreProps(), docxDocument(), docxDocumentRels(), docxRels(), docxStyles() (+13 more)

### Community 10 - "nsis"
Cohesion: 0.15
Nodes (19): blockFromNode(), blockTextMap(), buildFindRegExp(), clearFind(), closeFind(), collectFindRanges(), escapeRegExp(), findOptions() (+11 more)

### Community 11 - "linux"
Cohesion: 0.26
Nodes (14): bytesToDataUrl(), docxFlag(), docxImage(), docxInline(), docxKid(), docxKids(), docxParagraph(), docxPlain() (+6 more)

### Community 12 - "linux"
Cohesion: 0.20
Nodes (12): editDistance(), handleProof(), htmlToWords(), collect(), isKnownArabic(), normAr(), runGrammarCheck(), runSpellCheck() (+4 more)

### Community 13 - "scripts"
Cohesion: 0.16
Nodes (16): applyAdvancedPage(), applyWatermarks(), brandVisible(), isValidFontValue(), liveWatermark(), loadSystemFonts(), normalizeWatermark(), populateFontOptions() (+8 more)

### Community 14 - "scripts"
Cohesion: 0.19
Nodes (20): backCoverHtml(), backFeaturesHtml(), backFootMeta(), blankSectionHtml(), coverElTools(), coverHtml(), footAuthorHtml(), frameHtml() (+12 more)

### Community 15 - "toast"
Cohesion: 0.05
Nodes (119): addComment(), afterTableChange(), appendNoteItem(), applyBlockClass(), applyBorderClass(), applyFontSizeToSelection(), applyInlineClass(), applyInlineStyle() (+111 more)

### Community 16 - "bodyFromNode"
Cohesion: 0.18
Nodes (11): bodyFromNode(), gridToTableHtml(), hideQuickBar(), positionFormatPopover(), renderFormatPopover(), selectedLines(), selectionBlockInfo(), splitDelimitedRows() (+3 more)

### Community 17 - "qaExec"
Cohesion: 0.60
Nodes (5): qaApplyListStyle(), qaCurrentList(), qaExec(), qaSyncToolbar(), qaTargetField()

### Community 18 - "app.js"
Cohesion: 0.04
Nodes (50): caretBlockList(), closeArabicMore(), createZip(), disarmPainter(), fillRefTargets(), getTableContext(), handleInsert(), hidePasteChip() (+42 more)

### Community 19 - "renderReview"
Cohesion: 0.29
Nodes (7): fmtTime(), handleReview(), openCommentDialog(), openReviewDialog(), renderReview(), reviewCard(), toggleTracking()

### Community 20 - "createZip"
Cohesion: 0.50
Nodes (4): createZip(), zipCentralHeader(), zipEndCentralDirectory(), zipLocalHeader()

### Community 21 - "io.test.mjs"
Cohesion: 0.05
Nodes (37): collect(), css, faces, html, js, ranges, read(), template (+29 more)

### Community 22 - "activeDoc"
Cohesion: 0.08
Nodes (51): activeDoc(), addBlankPage(), addSection(), applyCustomMargins(), applyMargins(), applyPageSize(), applySplitChunks(), applyUndoSnapshot() (+43 more)

### Community 23 - "with"
Cohesion: 0.05
Nodes (46): name, runs-on, steps, strategy, GITHUB_TOKEN, artifact, command, files (+38 more)

### Community 24 - "with"
Cohesion: 0.05
Nodes (46): name, runs-on, steps, strategy, GITHUB_TOKEN, artifact, command, files (+38 more)

### Community 25 - "midad/midad-desktop/main.js"
Cohesion: 0.09
Nodes (31): { contextBridge, ipcRenderer }, { app, BrowserWindow, Menu, dialog, session, shell, ipcMain }, appIconPath(), autoUpdateSupported(), backupsDir(), beginDownload(), buildMenu(), checkForUpdatesManually() (+23 more)

### Community 26 - "normalizeDoc"
Cohesion: 0.08
Nodes (40): askConfirm(), closeSidebar(), coverClassOk(), docCardHtml(), docxTitleFromZip(), duplicateDoc(), emptyLibraryHtml(), handleDocxImport() (+32 more)

### Community 27 - "midad-desktop/main.js"
Cohesion: 0.14
Nodes (28): { app, BrowserWindow, Menu, dialog, session, shell, ipcMain }, appIconPath(), autoUpdateSupported(), backupsDir(), beginDownload(), buildMenu(), checkForUpdatesManually(), createWindow() (+20 more)

### Community 28 - "steps"
Cohesion: 0.08
Nodes (30): env, name, runs-on, steps, ANDROID_HOME, ANDROID_SDK_ROOT, GH_TOKEN, jobs (+22 more)

### Community 29 - "updRender"
Cohesion: 0.15
Nodes (26): handleUpdateCancelled(), handleUpdateError(), handleUpdateFound(), handleUpdateReady(), handleUpdateResult(), hideUpdateBanner(), openUpdateCenter(), setUpdState() (+18 more)

### Community 30 - "onCanvasPointerDown"
Cohesion: 0.15
Nodes (22): applyHeight(), applySize(), applyWidth(), bodyWidth(), cycleLayer(), deselectAll(), elementOf(), heightOf() (+14 more)

### Community 31 - "backCoverHtml"
Cohesion: 0.19
Nodes (20): backCoverHtml(), backFeaturesHtml(), backFootMeta(), blankSectionHtml(), coverElTools(), coverHtml(), footAuthorHtml(), frameHtml() (+12 more)

### Community 32 - "midad-desktop/package.json"
Cohesion: 0.12
Nodes (18): author, email, name, dependencies, electron-updater@^6.3.9, description, devDependencies, electron@^33.0.0 (+10 more)

### Community 33 - "runFind"
Cohesion: 0.17
Nodes (17): blockTextMap(), buildFindRegExp(), clearFind(), closeFind(), collectFindRanges(), escapeRegExp(), findOptions(), findTextBlocks() (+9 more)

### Community 34 - "midad/midad-desktop/package.json"
Cohesion: 0.15
Nodes (15): dependencies, electron-updater@^6.3.9, description, devDependencies, electron@^33.0.0, electron-builder@^25.1.8, homepage, electron (+7 more)

### Community 35 - "syncEditorChrome"
Cohesion: 0.16
Nodes (15): applyAdvancedPage(), brandVisible(), isValidFontValue(), liveWatermark(), loadSystemFonts(), normalizeWatermark(), populateFontOptions(), renderCoverElementsToggles() (+7 more)

### Community 36 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, check:release, check:release:live, dist, dist:linux, dist:linux:arm64, dist:linux:x64, dist:portable (+6 more)

### Community 37 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, check:release, check:release:live, dist, dist:linux, dist:linux:arm64, dist:linux:x64, dist:portable (+6 more)

### Community 38 - "docxToSections"
Cohesion: 0.26
Nodes (14): bytesToDataUrl(), docxFlag(), docxImage(), docxInline(), docxKid(), docxKids(), docxParagraph(), docxPlain() (+6 more)

### Community 39 - "spellIssues"
Cohesion: 0.18
Nodes (13): applyAutoCorrect(), editDistance(), handleProof(), htmlToWords(), collect(), isKnownArabic(), normAr(), runGrammarCheck() (+5 more)

### Community 40 - "exportDocx"
Cohesion: 0.21
Nodes (13): bodyToWml(), collectImages(), docxContentTypes(), docxCoreProps(), docxDocument(), docxDocumentRels(), docxRels(), docxStyles() (+5 more)

### Community 41 - "build"
Cohesion: 0.18
Nodes (11): build, appId, directories, files, productName, publish, win, output (+3 more)

### Community 42 - "nsis"
Cohesion: 0.20
Nodes (10): nsis, allowToChangeInstallationDirectory, artifactName, createDesktopShortcut, createStartMenuShortcut, deleteAppDataOnUninstall, oneClick, perMachine (+2 more)

### Community 43 - "build"
Cohesion: 0.20
Nodes (10): build, appId, directories, files, productName, publish, win, output (+2 more)

### Community 44 - "nsis"
Cohesion: 0.20
Nodes (10): nsis, allowToChangeInstallationDirectory, artifactName, createDesktopShortcut, createStartMenuShortcut, deleteAppDataOnUninstall, oneClick, perMachine (+2 more)

### Community 45 - "insertHtml"
Cohesion: 0.28
Nodes (9): appendNoteItem(), hidePasteChip(), insertEquation(), insertHtml(), insertReference(), pasteMovable(), refLabel(), renumberQuestions() (+1 more)

### Community 46 - "linux"
Cohesion: 0.22
Nodes (9): linux, artifactName, category, description, executableName, icon, maintainer, synopsis (+1 more)

### Community 47 - "linux"
Cohesion: 0.22
Nodes (9): linux, artifactName, category, description, executableName, icon, maintainer, synopsis (+1 more)

### Community 48 - "rules"
Cohesion: 0.29
Nodes (6): extends, rules, no-inline-style, prefer-native-element, void-style, html-validate:recommended

### Community 49 - "renderReview"
Cohesion: 0.29
Nodes (7): fmtTime(), handleReview(), openCommentDialog(), openReviewDialog(), renderReview(), reviewCard(), toggleTracking()

### Community 50 - "desktop"
Cohesion: 0.33
Nodes (6): Categories, Comment, GenericName, Keywords, Name, desktop

### Community 51 - "desktop"
Cohesion: 0.33
Nodes (6): Categories, Comment, GenericName, Keywords, Name, desktop

### Community 52 - "hideQuickBar"
Cohesion: 0.40
Nodes (5): hideQuickBar(), positionFormatPopover(), renderFormatPopover(), toggleFormatPopover(), updateQuickBar()

### Community 53 - "placeCaretInBody"
Cohesion: 0.50
Nodes (4): caretBlockList(), isEmptyParagraph(), placeCaretInBody(), setCaret()

### Community 54 - "readDocxZip"
Cohesion: 0.50
Nodes (4): inflateRawBytes(), readDocxZip(), zipU16(), zipU32()

### Community 55 - "openQaDialog"
Cohesion: 0.50
Nodes (4): openQaDialog(), openQaEditor(), qaSanitize(), qaSetMode()

### Community 56 - "author"
Cohesion: 0.67
Nodes (3): author, email, name

## Knowledge Gaps
- **1 isolated node(s):** `html-validate:recommended`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 287 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `build` connect `build` to `midad-desktop/package.json`, `nsis`, `linux`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `syncBodyFromDom()` (e.g. with `app.js` and `applyBorderClass()`) actually correct?**
  _`syncBodyFromDom()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `html-validate:recommended` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `midad-desktop/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08953900709219859 - nodes in this community are weakly interconnected._
- **Why does `toast()` connect `midad/midad-desktop/main.js` to `midad-desktop/package.json`, `normalizeDoc`, `release`, `release`, `midad-desktop/scripts/check-release-assets.js`, `nsis`, `with`, `nsis`, `linux`, `insertHtml`, `bodyFromNode`, `qaExec`, `renderReview`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Should `midad/midad-desktop/main.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14728682170542637 - nodes in this community are weakly interconnected._
- **Why does `build` connect `build` to `midad/midad-desktop/package.json`, `nsis`, `linux`?**
  _High betweenness centrality (0.002) - this node is a cross-community bridge._