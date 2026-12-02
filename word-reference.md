# مرجع شامل لبرنامج Microsoft Word (عربي) — مع الخوارزميات و OOXML

> ملف مرجع مجمع: أدوات التحرير، تنسيق النصوص، تنسيق الصور/الجداول/الأشكال، خوارزميات Word (م公知/مستنتج)، ومخططات انسيابية، و OOXML schema.

---

## 1. أدوات تحرير النصوص (Editing Tools)

### 1.1 Home tab — Clipboard
- **Paste** (Ctrl+V): لصق. خيارات: Keep Source Formatting / Merge Formatting / Keep Text Only / Picture / Use Destination Styles. Paste Special (Alt+Ctrl+V).
- **Cut** (Ctrl+X), **Copy** (Ctrl+C).
- **Format Painter**: نسخ تنسيق (دبل كليك لتطبيق متكرر).
- **Office Clipboard**: حتى 24 عنصراً (Ctrl+C+C).

### 1.2 Home tab — Font
- Font, Font Size, Grow/Shrink, Bold (Ctrl+B), Italic (Ctrl+I), Underline (Ctrl+U), Strikethrough, Double Strikethrough, Superscript (Ctrl+Shift+=), Subscript (Ctrl+=), Change Case (Shift+F3), Font Color, Text Highlight Color, Clear Formatting (Ctrl+Space).

### 1.3 Home tab — Paragraph
- Alignment (L/C/R/J), Indent, Spacing (Before/After, Line spacing), Bullets, Numbering, Multilevel List, Borders, Shading, Sort, Show/Hide marks (Ctrl+Shift+8).

### 1.4 Home tab — Styles
- Quick Styles gallery, Create/Modify Style, Apply Styles pane (Ctrl+Shift+S), Clear All Formatting (Ctrl+Shift+N).

### 1.5 Home tab — Editing
- Find (Ctrl+F), Replace (Ctrl+H), Select, Spelling & Grammar (F7), Thesaurus (Shift+F7), Translate, Language (Set Proofing Language).

### 1.6 Insert tab
- Pages: Page Break (Ctrl+Enter), Blank Page, Cover Page, Page Number.
- Tables: Insert Table, Draw Table, Convert Text to Table.
- Illustrations: Pictures, Shapes, Icons, SmartArt, Chart, Screenshot.
- Media: Online Video.
- Links: Hyperlink (Ctrl+K), Bookmark, Cross-reference.
- Header/Footer, Page Number.
- Text: Text Box, WordArt, Drop Cap, Signature Line, Date & Time, Object, Equation (Alt+=), Symbol.
- Comments (Ctrl+Alt+M).

### 1.7 Design tab
- Themes, Document Formatting (Colors/Fonts/Paragraph Spacing/Effects), Watermark, Page Color, Page Borders, Style Sets.

### 1.8 Layout/Page Layout tab
- Margins, Orientation, Size, Columns, Breaks, Line Numbers, Hyphenation, Position, Wrap Text, Align, Group, Rotate, Indent/Spacing.

### 1.9 Review tab
- Spelling & Grammar (F7), Thesaurus (Shift+F7), Word Count, Read Aloud, Translate, New Comment (Ctrl+Alt+M), Delete Comment, Track Changes (Ctrl+Shift+E), Accept/Reject, Compare, Combine, Restrict Editing, Block Authors.

### 1.10 View tab
- Views: Read Mode, Print Layout, Web Layout, Outline, Draft. Show: Ruler, Gridlines, Navigation Pane, Zoom. Window: New Window, Arrange All, Split, Switch Windows. Macros.

### 1.11 Help tab (Microsoft 365)
- Search help, Contact Support, Feedback, Training, What's New.

### 1.12 General shortcuts
- Ctrl+Z / Ctrl+Y (Undo/Redo), Ctrl+S (Save), F12 (Save As), Ctrl+P (Print), Ctrl+N (New), Ctrl+O (Open), Ctrl+W (Close), F1 (Help), Alt (KeyTips).

### 1.13 Advanced editing aids
- AutoCorrect (Options → Proofing → AutoCorrect Options): Replace text, Math AutoCorrect, AutoFormat As You Type.
- Find & Replace advanced: Match case, Whole words, Wildcards (? * < > [ ] ( ) @ { }), Special chars (^p ^t ^w), Format search/replace.
- Go To (Ctrl+G): Page/Section/Line/Bookmark/Comment/Footnote/Endnote/Field/Table/Graphic/Object/Equation.
- Language → Set Proofing Language: Arabic (Saudi Arabia) etc.

---

## 2. طرق تنسيق النصوص (Text Formatting)

### 2.1 Character formatting
- Font family (Arabic: Traditional Arabic, Simplified Arabic, Arial, Tahoma, Amiri, Cairo).
- Size (11pt default), Color (Theme vs Standard), Bold/Italic/Underline (options), Strikethrough, Superscript/Subscript, Change Case.
- Character Spacing: Spacing (Expanded/Condensed), Kerning, Scaling (50–200%), Ligatures (None/Standard/Contextual/Historical/Discretionary), Number spacing (Proportional/Tabular), Number forms (Lining/Old-style), Stylistic sets, Contextual alternates (Arabic).
- Text Effects: Shadow, Outline, Emboss, Engrave, Glow, Reflection, 3-D (Design → Text Effects).

### 2.2 Paragraph formatting
- Alignment: Left/Center/Right/Justify. Arabic: Right or Justify (with Kashida).
- Indentation: Left/Right, First line, Hanging.
- Spacing: Before/After (pt), Line spacing (1.0/1.15/1.5/2.0/At least/Exactly/Multiple).
- Tab stops: Left/Center/Right/Decimal/Bar with leaders (dots/dashes/lines).
- Keep with next, Keep lines together, Page break before, Widow/Orphan control.
- RTL: Paragraph → Right-to-Left (Alt+Ctrl+Shift+Right Arrow).

### 2.3 Lists
- Bullets (Define New Bullet), Numbering (Define New Number Format), Multilevel List (link to Heading styles), Restart/Continue numbering, Set Numbering Value.

### 2.4 Styles & Headings
- Heading 1–9, Title, Subtitle, Quote, Intense Quote. Modify Style, New Style, Style Inspector, Organizer, Style Sets, Themes (Colors/Fonts/Effects).

### 2.5 Table of Contents
- References → TOC: Automatic/Manual/Custom. Update (F9): page numbers only / entire table. Field: `{ TOC \o "1-3" \h \z \u }`. Index (Alt+Shift+X), Table of Figures, Table of Authorities.

### 2.6 Breaks & Sections
- Page Break (Ctrl+Enter), Column Break, Section Break (Next Page/Continuous/Even/Odd Page). Use for changing orientation/margins/header per section.

### 2.7 Margins, Header/Footer, Page Numbers
- Margins: Normal/Narrow/Moderate/Wide/Mirrored/Custom.
- Header/Footer: Different First Page, Different Odd & Even. Insert: Page Number, Date & Time, Document Property, Quick Parts, Picture.
- Page Number Format: 1,2,3 / a,b,c / i,ii,iii; Start at. "Page X of Y".
- Fields: { PAGE }, { NUMPAGES }, { SECTION }, { DATE }.

### 2.8 RTL & Arabic
- Language → Set Proofing Language: Arabic (Saudi Arabia) etc. "Detect language automatically" (may mis-detect).
- Direction (RTL): Home → Paragraph → Right-to-Left. Shortcuts: Ctrl+Right Shift (text), Alt+Ctrl+Shift+Right Arrow (paragraph).
- Complex Script font: Font dialog → Complex Script font/size.
- Numeral: Language → Numeral (Context / Arabic-Indic / Hindi). Context = Arabic-Indic after Arabic text.
- Kashida (تطويل): Justify alignment applies automatically; manual Tatweel via Symbol (U+0640).
- Diacritics (تشكيل): Insert → Symbol → Arabic subset (Fatha U+064E, Damma U+064F, Kasra U+0650, Sukun U+0652, Shadda U+0651, Tanwin).
- BiDi marks: LRM (U+200E), RLM (U+200F), LRE/RLE/PDF, LRO/RLO, LRI/RLI/FSI/PDI — for fixing number/URL ordering in Arabic text.

---

## 3. تنسيق الصور/الجداول/الأشكال (Pictures/Tables/Shapes)

### 3.1 Insert Pictures
- Insert → Pictures: From File, Stock Images, Online Pictures, Screenshots.
- Insert → Icons (SVG), Shapes, SmartArt, Chart, Online Video.

### 3.2 Picture Format
- Remove Background, Corrections (Brightness/Contrast/Sharpness), Color (Saturation/Tone/Recolor/Transparent), Artistic Effects, Transparency, Compress Pictures, Change Picture, Reset Picture.
- Picture Border, Picture Effects (Shadow/Reflection/Glow/Soft Edges/Bevel/3-D Rotation), Picture Layout (to SmartArt).
- Crop (manual/shape/aspect ratio/Fill/Fit), Size (H/W, lock aspect ratio), Rotate.

### 3.3 Wrap Text (Layout)
- In Line with Text, Square, Tight, Through, Top and Bottom, Behind Text, In Front of Text. Edit Wrap Points (for Tight/Through).

### 3.4 Position & Arrange
- Position (In Line / With Text Wrapping presets), Bring Forward/Send Backward, Align, Group/Ungroup, Selection Pane, Rotate (Free Rotate, More Rotation Options).

### 3.5 Shapes & SmartArt
- Shapes: Format (Shape Fill/Outline/Effects), Text in Shape (Margins/Columns/Vertical Alignment/Text Direction/AutoFit).
- SmartArt Design: Add Shape, Promote/Demote, Move Up/Down, Change Layout/Colors/Styles, Convert to Text/Shape.
- SmartArt Format: Shape/Text Fill/Outline/Effects, Size, Position, Wrap Text.

### 3.6 Charts
- Chart Design: Add Chart Element, Quick Layout, Change Colors, Chart Styles, Switch Row/Column, Select Data, Edit Data.
- Format: Format Selection, Size/Position, Arrange. Types: Column, Line, Pie, Bar, Area, Scatter, Stock, Surface, Radar, Combo, Histogram, Box & Whisker, Waterfall, Funnel, Map.

### 3.7 Tables
- Insert: Insert Table, Draw Table, Convert Text to Table, Excel Spreadsheet, Quick Tables.
- Table Design: Table Style Options (Header Row/First Column/Total Row/Last Column/Banded Rows/Columns), Table Styles (Light/Medium/Dark + New/Modify), Shading, Borders (gallery + pen + Eraser), Draw Table, Eraser.
- Layout: Select, View Gridlines, Delete, Insert (Above/Below/Left/Right), Merge/Split Cells, Split Table, AutoFit (Contents/Window/Fixed), Cell Size (H/W), Alignment (9-point grid), Cell Margins, Text Direction, Repeat Header Rows, Convert to Text, Sort, Formula (SUM/AVERAGE/COUNT/MAX/MIN/cell refs/IF), Properties (alignment/text wrapping/indent/borders/shading/row height/repeat header/allow break/cell margins/vertical alignment/text direction/alt text).

### 3.8 Objects & Advanced
- Text Box: Format → Text Box (Margins/Columns/Vertical Alignment/Text Direction/AutoFit, Link Text Boxes).
- WordArt: Format → WordArt Styles (Fill/Outline/Effects, Transform).
- Drop Cap: None/Dropped/In Margin, options (Font/Lines/Distance).
- Equation (Alt+=): Design tab (Symbols/Structures: Fraction/Script/Radical/Integral/Large Operator/Bracket/Function/Accent/Limit/Operator/Matrix), Equation Options (Professional/Linear), Save as New Equation.
- Symbol: More Symbols (Arabic/Greek/Math/Currency/General Punctuation/Arrows).
- Footnotes/Endnotes: Insert (Alt+Ctrl+F / Alt+Ctrl+E), Next/Previous, Show Notes, Location/Format/Start at/Numbering/Convert.
- Captions: Insert Caption (Figure/Table/Equation), AutoCaption, Numbering (with chapter number).
- Cross-reference: Heading/Bookmark/Footnote/Endnote/Equation/Figure/Table, Insert as hyperlink.
- Citations & Bibliography: Insert Citation (APA/MLA/Chicago/Turabian/IEEE/ISO 690/GOST), Bibliography, Manage Sources, Style.

---

## 4. خوارزميات Word (Algorithms)

### 4.1 Pipeline العام
Input → Document Model Update → Spell/Grammar (async) + Layout Engine → Rendering (DirectWrite/Core Text) → Display. Plus Undo/Redo stack, AutoSave/Co-authoring.

### 4.2 Line Breaking
- **Greedy** (not Knuth-Plass). Steps: shape (complex script) → BiDi reorder (UAX #9) → measure runs → greedy line fill → hyphenation (if enabled) → justify (spaces or Kashida for Arabic).
- Pseudo-code provided in earlier deep-dive.

### 4.3 Pagination
- Greedy page-breaking with constraints: Widow/Orphan control, Keep with next, Keep lines together, Page break before, table row break, Repeat header rows.

### 4.4 BiDi (UAX #9)
- Paragraph level → Explicit marks (LRE/RLE/PDF/LRO/RLO/LRI/RLI/FSI/PDI) → Implicit (strong/weak/neutral) → Reordering → Arabic shaping.
- LRM/RLM use cases: URL/phone number in Arabic text.

### 4.5 Table Autofit
- Fixed / AutoFit to Contents (min/max content width) / AutoFit to Window (distribute proportionally).

### 4.6 Float Placement
- Anchor paragraph → bounding box + wrap points → shorten lines around float → Top/Bottom/Behind/In Front.

### 4.7 Spell Check
- Tokenization → dictionary lookup (hash set) → Arabic morphological validation (strip affixes, check root) → suggestions (Damerau-Levenshtein) → rank by frequency/context.

### 4.8 AutoCorrect
- Trie/hash map (trigger → replacement). On space/punct, check last token. Math AutoCorrect separate trie.

### 4.9 Find & Replace (Wildcards)
- Word's wildcard syntax (not full regex): ? * < > [ ] ( ) @ { } ! & \1..\\9. Scan runs; replace with backrefs.

### 4.10 Undo/Redo
- Command pattern (stack of UndoUnits). Coalescing for rapid typing (time threshold). Memory limit configurable.

### 4.11 Track Changes (Diff)
- LCS-based diff → revisions (ins/del/move/format). Stored as <w:ins>, <w:del>, etc. Compare Documents similar.

### 4.12 File Format (OOXML)
- ZIP + XML. Read: unzip → parse XML (SAX) → build model. Write: serialize → XML → ZIP (DEFLATE). Legacy .doc: OLE2 compound file.

### 4.13 Rendering
- Windows: DirectWrite (Direct2D) — glyph shaping, hinting, ClearType subpixel. Mac: Core Text. Arabic: OpenType GSUB/GPOS.

### 4.14 AI (Microsoft 365)
- Editor (NLP models), Read Aloud (TTS via Azure), Translate (neural MT), Remove Background (image segmentation), Co-authoring (OT/CRDT-like).

### 4.15 Accuracy Notes
- Word uses greedy line-breaking (not Knuth-Plass) — research indicates.
- BiDi = UAX #9 (confirmed standard).
- Spell check = proprietary (not Hunspell).
- Track Changes = likely LCS (not confirmed).
- DirectWrite on Windows (confirmed).

---

## 5. مخططات انسيابية (Flowcharts)

### 5.1 Save
Input → check modified → format (docx/doc/pdf) → build (XML/binary/render) → compress (DEFLATE/OLE2) → write to disk/cloud → update props.

### 5.2 Print
Print → ensure print layout → send to driver → spool → render pages → output (printer/PDF).

### 5.3 Spell Check
Start → scope (selection/doc) → tokenize → for each word: dictionary? → morphological valid (Arabic)? → mark misspelled → generate suggestions (Damerau-Levenshtein) → rank → show.

### 5.4 Track Changes
Edit → if tracking on → compute diff (LCS) → mark revision (ins/del) → store → display with markup → Accept/Reject.

### 5.5 Find & Replace
Open → input strings → set options → scan runs → match? → replace (or prompt) → continue/end.

### 5.6 TOC
Insert → scan Heading styles (1-9) → collect entries + page numbers → build TOC field → render → update (F9).

### 5.7 Export to PDF
Export → compute print layout → render pages → write PDF (XPS-based) → embed fonts (subset) → save.

### 5.8 Undo Stack
Edit → create UndoUnit → coalesce? (typing, time < threshold) → merge or push → stack. Ctrl+Z → pop → reverse → push redo.

### 5.9 Co-authoring Sync
Local edit → operation → transform (OT) → send to server → merge → broadcast → apply → re-render.

### 5.10 Kashida Justification (Arabic)
Line with extra space → find kashida-eligible positions → sort by priority → add tatweel width → render.

---

## 6. OOXML Schema

### 6.1 Package structure
```
docx (ZIP)
├── [Content_Types].xml
├── _rels/.rels
├── docProps/{app.xml, core.xml}
└── word/
    ├── document.xml (main body)
    ├── styles.xml, numbering.xml, settings.xml, fontTable.xml
    ├── theme/theme1.xml
    ├── media/image1.png
    └── _rels/document.xml.rels
```

### 6.2 document.xml — minimal example
(See earlier detailed example with paragraph, table, sectPr, bidi, etc.)

### 6.3 Key elements
- w:document, w:body, w:p, w:pPr, w:r, w:rPr, w:t, w:tbl, w:tr, w:tc, w:tcPr, w:sectPr, w:br, w:tab, w:fldSimple/w:fldChar, w:drawing.

### 6.4 Fields (PAGE)
`<w:fldChar w:fldCharType="begin"/>` + `<w:instrText> PAGE </w:instrText>` + `<w:fldChar w:fldCharType="end"/>` or `<w:fldSimple w:instr="PAGE"/>`.

### 6.5 Styles (styles.xml)
`<w:style w:type="paragraph" w:styleId="Heading1">` with basedOn, next, rPr, pPr.

### 6.6 Numbering (numbering.xml) — multilevel
- abstractNum with lvl (ilvl 0-8), numFmt, lvlText, lvlJc, pPr (ind), rPr.
- num (numId) linking to abstractNumId, with lvlOverride/startOverride.
- Reference: `<w:numPr><w:ilvl/><w:numId/></w:numPr>` in pPr.

### 6.7 Themes (theme1.xml) — color scheme
- clrScheme: dk1, lt1, dk2, lt2, accent1-6, hlink, folHlink.
- fontScheme: majorFont/minorFont with latin/ea/cs (complex script for Arabic).
- fmtScheme: fillStyleLst, lnStyleLst, effectStyleLst, bgFillStyleLst.
- schemeClr references: accent1, dk1, etc.

### 6.8 DrawingML shapes
- spPr: xfrm (off/ext), prstGeom/custGeom, solidFill/gradFill/pattFill/blipFill/noFill, ln (w/cap/cmpd/prstDash), effectLst (outerShdw/glow/softEdge/reflection/innerShdw), scene3d/sp3d.
- Geometry presets: rect, roundRect, ellipse, triangle, star*, arrow*, etc. with avLst adjust values.
- Fill types: solid, gradient, pattern, picture, noFill.

### 6.9 Footnotes/Endnotes
- footnotes.xml: w:footnote (type="separator"/"continuationSeparator"/user), w:footnoteRef, settings w:footnotePr (pos/numFmt/numStart/numRestart).
- endnotes.xml: same with w:endnote/w:endnoteRef.
- Reference in document: `<w:footnoteReference w:id="..."/>`.

### 6.10 Track Changes
- w:ins (id/author/date), w:del (w:delText), w:moveFrom/w:moveTo, w:rPrChange/w:pPrChange.
- Settings: w:trackRevisions, w:revisionView.

### 6.11 Headers/Footers & Comments & Relationships & Content Types
- sectPr: headerReference/footerReference (r:id).
- header1.xml/footer1.xml with fields.
- comments.xml: w:comment with range markers.
- document.xml.rels: Relationship entries (styles/numbering/settings/image/header/footer/footnotes/endnotes/comments).
- [Content_Types].xml: Default (rels/xml/png) + Override (per part).

---

## 7. BiDi deep (Arabic) — LRO/RLO/Isolates

- LRO (U+202D): force LTR override; RLO (U+202E): force RTL override (used in spoofing attacks).
- Isolates (U+2066-2069): LRI/RLI/FSI/PDI — preferred for inline; don't affect surrounding text.
- FSI (U+2068): auto-detect direction for unknown text.
- Arabic shaping: GSUB features (init/medi/fina/isol/rlig/calt) applied after BiDi reordering.

---

## 8. ملاحظات إصدارات

- Word 2010/2013: "Page Layout" tab (not "Layout"); no "Design" tab; no "Editor".
- Word 2016: "Design" tab introduced; "Layout" renamed.
- Word 2019/2021/Microsoft 365: "Editor" pane, "Icons", "Stock Images", "Read Aloud", "Translate", "Co-authoring" with AutoSave.
- Word for Mac: ⌘ shortcuts; some dialogs differ.
- Word Online: no macros, no advanced fields, limited equation editor, limited Track Changes.

---

## 9. أفضل الممارسات للعربية

1. Set proofing language to Arabic (Saudi Arabia).
2. Use Right-to-Left for text (or Context).
3. Prefer Justify with Kashida (not plain Justify) to avoid "rivers".
4. Use Heading styles (1-9) for Navigation Pane & TOC.
5. Use Section Breaks (not Page Break) for changing orientation/margins of one page.
6. Enable "Different First Page" in Header/Footer for title/cover.
7. Use "Repeat Header Rows" for multi-page tables.
8. Use LRM/RLM or Isolates for numbers/URLs/emails in Arabic text.
9. Use Theme Colors (not Standard) for consistency.
10. Use Keep with next / Keep lines together / Page break before for pagination control.

---

## 10. مراجع (References)

- Microsoft Docs: https://learn.microsoft.com/office/
- OOXML Spec: ECMA-376 (Part 1-4) / ISO/IEC 29500.
- Unicode Standards: UAX #9 (BiDi), UAX #14 (Line Breaking), UAX #29 (Text Segmentation).
- OpenType Spec: https://docs.microsoft.com/typography/opentype/spec/
- USPTO: https://patft.uspto.gov/ (verify patents)
- Google Patents: https://patents.google.com/ (verify patents)

---

*تم تجميع هذا الملف من جلسات تعميق متعددة. للحصول على تفاصيل "رسمية" (exact internals)، راجع Microsoft Docs + ECMA-376 + Unicode standards (Word مغلق المصدر).*
