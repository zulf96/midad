# Microsoft Word Desktop UI and Document-Editing Interaction Model

**Research report — primary/official Microsoft sources only**

Prepared for the mídad research notes. Every factual claim below is followed by a link to an official Microsoft page (Microsoft Support, Microsoft Learn, or the Windows/Office UX design guidelines published on Microsoft Learn).

---

## 0. Scope, method, and source index

### 0.1 Method and limitations

- All substantive claims were read directly from pages hosted on `support.microsoft.com` or `learn.microsoft.com`. The Internet Archive's CDX index was used **only to discover exact current Microsoft URLs**; no content was taken from it.
- Some of the most detailed UI guidance Microsoft publishes is the Windows/Office-era **Windows UX Guidelines** on Microsoft Learn. Microsoft itself labels these pages as written for Windows 7 and states that "much of the guidance still applies in principle, but the presentation and examples do not reflect our current design guidance" ([Ribbons](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons), [Dialog Boxes](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box), [Status Bars](https://learn.microsoft.com/en-us/windows/win32/uxguide/ctrl-status-bars), [Keyboard](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)). Where this report relies on them, that is stated.
- Microsoft's current help corpus is partially migrated: some earlier Microsoft Support articles now render only "This article has been retired" (for example, [Minimize or expand the ribbon](https://support.microsoft.com/en-us/office/minimize-or-expand-the-ribbon-00af0de2-f680-4533-868d-c3f1ce2632e0)). Where that happened, the live replacement article was used instead.
- Coverage gap disclosed: the official pages consulted describe **Print Layout, Read Mode, Outline, and Draft** in detail, but do not contain a dedicated current definition of **Web Layout**. Web Layout is therefore mentioned only where an official source supports it, and the gap is called out in §2.2 rather than filled with secondary-material assumptions.

### 0.2 Source index

| ID | Official Microsoft source | Used for |
|---|---|---|
| S1 | [Windows 7 Ribbons — Win32 apps (Microsoft Learn)](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons) | Ribbon anatomy, task grouping, contextual/modal tabs, dialog launchers, keytips, galleries, live preview, scaling, labels, customization principles |
| S2 | [Customize the ribbon in Office — Microsoft Support](https://support.microsoft.com/en-us/office/customize-the-ribbon-in-office-00f24ca7-6021-48d3-9514-a31a460ecb31) | Live ribbon collapse/expand methods, Ribbon Display Options, tab/group/command customization, limits |
| S3 | [Keyboard shortcuts in Word — Microsoft Support](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2) | Key Tips, access keys, ribbon keyboard navigation, view shortcuts, zoom, selection, navigation, context menu, F6 status bar, function keys |
| S4 | [Use the Navigation pane in Word — Microsoft Support](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word) | Navigation pane: Headings/Pages/Results, live highlight, reorder |
| S5 | [Use the Mini toolbar to format text — Microsoft Support](https://support.microsoft.com/en-us/word/use-the-mini-toolbar-to-format-text) | Selection-triggered mini toolbar, auto-dismiss, cannot be customized |
| S6 | [Read documents in Word — Microsoft Support](https://support.microsoft.com/en-us/word/read-documents-in-word) | Read Mode, zoom limitations, right-click reading actions, expand/collapse, resume reading |
| S7 | [Use Word views to read or edit your document — Microsoft Support](https://support.microsoft.com/en-us/word/use-word-views-to-read-or-edit-your-document) | Print Layout definition (mobile/phone scope), Mobile view, automatic view switching |
| S8 | [Word Options (Display) — Microsoft Support](https://support.microsoft.com/en-us/word/word-options-display) | Print Layout white-space option, formatting marks, tooltips, Backstage options entry |
| S9 | [Using the ruler in Word — Microsoft Support](https://support.microsoft.com/en-us/word/using-the-ruler-in-word) | View → Ruler, tab stops, left/right/first-line/hanging indents |
| S10 | [Show word count — Microsoft Support](https://support.microsoft.com/en-us/word/training/show-word-count) | Status bar word count, partial count on selection, click for detail |
| S11 | [View a page at a time, side by side in Word — Microsoft Support](https://support.microsoft.com/en-us/word/view-a-page-at-a-time-side-by-side-in-word) | Side-to-side vs vertical page movement and its effect on zoom |
| S12 | [Adjust indents and spacing — Microsoft Support](https://support.microsoft.com/en-us/word/adjust-indents-and-spacing) | Paragraph dialog, dialog box launcher, Preview, General/Indentation/Spacing tabs, Set as Default |
| S13 | [Create custom margins — Microsoft Support](https://support.microsoft.com/en-us/word/create-custom-margins) | Page Setup dialog path, section scope of settings |
| S14 | [Customize keyboard shortcuts in Word — Microsoft Support](https://support.microsoft.com/en-us/word/customize-keyboard-shortcuts) | Shortcut assignment/removal, conflict detection, save scope, keyboard-only customization |
| S15 | [Windows 7 Dialog Boxes (Design basics) — Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box) | Modal vs modeless, dialog anatomy, commit buttons, focus, access keys, cancellation, placement, progressive disclosure |
| S16 | [About Dialog Boxes — Win32 apps (Microsoft Learn)](https://learn.microsoft.com/en-us/windows/win32/dlgbox/about-dialog-boxes) | Formal modal/modeless definitions, owner window behavior, modeless search example |
| S17 | [Status Bars (Design basics) — Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/uxguide/ctrl-status-bars) | Status bar purpose, non-critical info, ordering, interactive status areas, tooltips |
| S18 | [Keyboard — Win32 apps (Microsoft Learn)](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard) | Access keys vs shortcut keys, tab order, default buttons, Enter/Esc, shortcut assignment rules |
| S19 | [Getting started with VBA in Office — Microsoft Learn](https://learn.microsoft.com/en-us/office/vba/library-reference/concepts/getting-started-with-vba-in-office) | All Office applications use the ribbon; Developer tab; Customize Ribbon entry point |

---

## 1. The Ribbon system

### 1.1 Anatomy and the core organizing principle

Microsoft defines a ribbon as "a command bar that organizes a program's features into a series of tabs at the top of a window," and states that using one increases discoverability, speeds learning, and can replace both the traditional menu bar and toolbars ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)). All Office applications use the ribbon, and the Developer tab is one of its tabs ([S19](https://learn.microsoft.com/en-us/office/vba/library-reference/concepts/getting-started-with-vba-in-office)).

The structural elements named by Microsoft are ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)):

- **Tabs** — the top-level mode selectors. **Core tabs** are always displayed; **contextual tabs** appear only when a particular object type is selected; **modal tabs** are core tabs shown for a temporary mode such as print preview.
- **Groups** — "a labeled set of closely related commands" inside a tab. The group label explains the common purpose of its commands.
- **Controls** — command buttons, check boxes, radio buttons, galleries, split buttons, menu buttons, text boxes with spin controls.
- **Application button** — the File/Backstage entry point for commands that act on the file or workspace (create, open, save, print, publish, options, exit). Microsoft says a ribbon must always have one ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
- **Quick Access Toolbar (QAT)** — a small customizable toolbar of frequently used commands, also mandatory in Microsoft's model; prepopulated with Save/Undo and, where relevant, Open and Print ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
- **Tab set** — a collection of contextual tabs for one object type; several tab sets can be visible simultaneously (e.g., a header in a table containing a picture) ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
- **Galleries** — graphical lists of choices; a *results-based* gallery shows the effect rather than the command; an *in-ribbon* gallery lives inside the ribbon rather than in a pop-up ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
- **Enhanced tooltips** — concisely explain the command and show its shortcut key; Microsoft says all ribbon commands should have them and that they largely eliminate the need for command-level Help ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
- **Dialog box launchers** — small buttons at the bottom of some groups that open a dialog containing related, usually infrequent, settings ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

The governing principle is **grouping by task and goal**: "Your most important goal in designing a ribbon is to facilitate finding commands quickly and confidently." Microsoft recommends task-/goal-based tab and group names, clear and unique command-to-tab mapping, the Home tab for the most frequent commands, at most seven core tabs (most programs should aim for four or fewer), and at most seven groups per tab with roughly 3–5 commands in most groups ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

Microsoft's recommended standard tabs, in order, are **Home** (most frequent commands; always first), **Insert**, **Page layout**, **Review**, **View** (last regular tab), and **Developer** (hidden by default) — plus standard contextual tabs **Format**, **Design**, and **Layout** ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)). Its standard groups include, on the main tab, **Clipboard, Font, Paragraph, Editing**; on Insert, **Tables, Illustrations**; on Page layout, **Themes, Page setup, Arrange**; on Review, **Proofing, Comments**; and on View, **Document views, Show/hide, Zoom, Window** ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

Microsoft explicitly warns against generic names ("Edit," "Format," "Tools," "Options," "Advanced," "More"), overly specific or surprising names, multiple paths to the same command, arbitrary placement, and marketing-driven placement on Home ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)). It also says commands that do not apply should be **disabled, not hidden**, because hiding changes the ribbon layout and makes it unstable ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

### 1.2 Rich commands, previews, and scaling

Commands are sized relative to frequency and importance rather than uniformly; large 32×32 icons are used for the most frequent commands; split buttons preserve one-click access to the common variant while exposing variations; galleries and live previews show results before commitment ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)). Microsoft requires a live preview to be applicable and revertable within 500 ms, and recommends in-ribbon galleries for frequent choices and drop-down galleries for infrequent ones ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)). Dynamic icons reflect current state — Microsoft cites Word changing the Styles gallery to reflect current styles and changing highlight/font color buttons to indicate the current effect ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

Scaling is a first-class design activity: there is no default ribbon width; groups are specified in up to three layouts and the largest combination that fits is shown; the smallest size is a single pop-up group icon ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

### 1.3 Contextual tabs

A contextual tab shows commands relevant only when a particular object type is selected; Microsoft advises using a regular tab with disabled commands instead when only a few frequently used commands are involved ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)). Each contextual tab set has a distinct color, and Microsoft recommends automatically selecting the first contextual tab when an object is inserted or double-clicked, and returning to the previously selected contextual tab when the user reselects an object of the same type; when the active contextual tab is removed, Home or the first tab becomes active ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)). Frequent general contextual commands belong on context menus and mini-toolbars specifically to avoid tab switching ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

In Word specifically, pressing Alt reveals Key Tips and the note in the official shortcut reference says "Additional tabs might appear depending on your selection in the document" ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).

### 1.4 Dialog launchers

Microsoft's rule: provide a dialog box launcher when there is a related dialog with **infrequently used** commands and settings; the dialog should contain the group's commands plus related ones, its name should match the group name, it must actually open a dialog, and it must not be used for frequent commands ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)). Microsoft also says common tasks should ideally require no dialog at all, while rarely used commands stay in dialogs ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

Word's **Paragraph** group is the canonical example: the official help article illustrates a "Dialog box launcher" icon and documents the **Paragraph** dialog box's General, Indentation, and Spacing options, its live **Preview** at the bottom, and **Set as Default** ([S12](https://support.microsoft.com/en-us/word/adjust-indents-and-spacing)). Page Setup is reached through **Layout → Margins → Custom Margins**, and the article notes that in a multi-section document the new margin setting applies only to the current section ([S13](https://support.microsoft.com/en-us/word/create-custom-margins)).

### 1.5 Customization boundaries

Users can reorder, rename, hide, add, and remove tabs and groups, add commands to custom groups, reorder/rename/remove those commands, reset customizations, and export/import a customization file; they cannot change the placement of the File tab, cannot remove commands from built-in groups, and cannot change the ribbon's size or the size of its text/icons ([S2](https://support.microsoft.com/en-us/office/customize-the-ribbon-in-office-00f24ca7-6021-48d3-9514-a31a460ecb31)). Customizations are per application, not shared automatically across Office apps ([S2](https://support.microsoft.com/en-us/office/customize-the-ribbon-in-office-00f24ca7-6021-48d3-9514-a31a460ecb31)). The design guideline behind this is that a ribbon itself is not customizable, while the QAT provides limited customization ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

---

## 2. The document canvas / workspace

### 2.1 How the page is presented

- **Print Layout** shows the document's entire page "just the way it will appear when it is printed on a sheet of paper," with text formatting, images, and page layout visible during editing ([S7](https://support.microsoft.com/en-us/word/use-word-views-to-read-or-edit-your-document); note that this particular article is scoped to Word for Android/iPhone/Mobile). Microsoft's Display options include **Show white space between pages in Print Layout view**, which displays the top and bottom margins including header and footer content ([S8](https://support.microsoft.com/en-us/word/word-options-display)).
- **Read Mode** hides writing tools and menus to leave more room for pages, automatically fits the layout to the device using columns and larger font sizes, and is exited via **View → Edit Document**; some editing features in Read Mode require switching to Edit mode ([S6](https://support.microsoft.com/en-us/word/read-documents-in-word)).
- **Page movement on the canvas** is a View-tab choice: **Side to Side** pages through the document like a book (touch, horizontal scroll bar, or mouse wheel) and **switches off the ability to pick a zoom setting**, while **Vertical** page movement restores zoom ([S11](https://support.microsoft.com/en-us/word/view-a-page-at-a-time-side-by-side-in-word)).
- **Formatting marks and tooltips** are display-layer concerns, not document content: Word Options → Display controls tab characters, spaces, paragraph marks, hidden text, object anchors, optional breaks/hyphens, and "Show all formatting marks"; the Home tab's **Show/Hide ¶** toggles this quickly ([S8](https://support.microsoft.com/en-us/word/word-options-display)).

### 2.2 View modes and their shortcuts

Microsoft states that "Word offers several different views of a document. Each view makes it easier to do certain tasks," and documents these view shortcuts ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)):

| View | Shortcut (Word for Windows) | Source |
|---|---|---|
| Read Mode | Alt+W, F | [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2) |
| Print Layout | Ctrl+Alt+P | [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2) |
| Outline | Ctrl+Alt+O | [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2) |
| Draft | Ctrl+Alt+N | [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2) |

Read Mode browses pages as a horizontal sequence with Left/Right arrow keys ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). **Outline view** is view-specific: promote/demote paragraph (Alt+Shift+Left/Right), move paragraphs up/down (Alt+Shift+Up/Down), expand/collapse text under a heading, show headings down to a level (Alt+Shift+1 … Alt+Shift+heading-level number); a paragraph's **Outline level** and "Collapsed by default" are settings in the Paragraph dialog ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2), [S12](https://support.microsoft.com/en-us/word/adjust-indents-and-spacing)). The **View** tab is the official access key target for "choose a document view or mode, such as Read Mode or Outline view," and also hosts zoom magnification and window management ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). Microsoft's ribbon guidance places a **Document views** group and a **Zoom** group on the standard View tab ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

> **Disclosed gap:** none of the consulted current official pages supplies a standalone definition of **Web Layout** view. The report therefore does not attribute a behavioral definition to Web Layout. Web Layout's existence as a Word view is implicitly covered by Microsoft's statement that Word offers several views and by the View tab's role as the view selector ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)); a precise official description would require a Microsoft source not available in this research pass.

### 2.3 Rulers

The ruler is toggled from **View → Ruler**. Once visible it sets tabs and indents: the left-end tab button cycles Left/Center/Right/Decimal/Bar tab stops; clicking the ruler places a stop and dragging a stop off the ruler removes it; the lower-left square marker moves the left indent, the lower-right triangle moves the right indent, the upper-left triangle sets a first-line indent, and the upper part of the lower marker sets a hanging indent ([S9](https://support.microsoft.com/en-us/word/using-the-ruler-in-word)). The same operations are available in the Paragraph dialog's Indentation section, with **Mirror indents** converting Left/Right into Inside/Outside for book-style printing ([S12](https://support.microsoft.com/en-us/word/adjust-indents-and-spacing)).

### 2.4 Zoom

Zoom is a first-class, multiply-accessible control: **Ctrl+Plus** zoom in, **Ctrl+Minus** zoom out, **Ctrl+0** return to 100%, and **Ctrl+Scroll** zoom with the mouse; these apply while focus is on the document ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). In Read Mode some zoom features may be limited, and Microsoft directs users to adjust view settings or switch to Print Layout for full zoom control ([S6](https://support.microsoft.com/en-us/word/read-documents-in-word)). Side-to-side page movement disables zoom selection until Vertical page movement is chosen ([S11](https://support.microsoft.com/en-us/word/view-a-page-at-a-time-side-by-side-in-word)). Microsoft's ribbon design guidance places **Zoom** in the standard View tab (and explicitly treats it as *not* an editing command) ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

### 2.5 Status bar

Word counts words while typing, and also counts pages, paragraphs, lines, and characters; the status bar shows word count, which is computed for a **selection** as a partial count alongside the document total, and clicking the word count opens the detailed counts ([S10](https://support.microsoft.com/en-us/word/training/show-word-count)). The keyboard model treats the status bar as a focusable pane: **F6** cycles among document, task pane, status bar, and ribbon; Shift+F6 reverses ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).

Microsoft's general status-bar guidance is directly applicable: a status bar sits at the bottom of a primary window and displays window state, background progress, or contextual information such as selection and keyboard state ([S17](https://learn.microsoft.com/en-us/windows/win32/uxguide/ctrl-status-bars)). It should contain information that is useful and relevant but **not crucial** — "users should never have to know what is in the status bar" — should be ordered current window status → progress → contextual information, should disable inapplicable modal status and remove inapplicable non-modal status, and interactive status areas should look like menu/split buttons with a drop-down arrow, show menus on left mouse-down, display hover tooltips, and not support right-click or double-click ([S17](https://learn.microsoft.com/en-us/windows/win32/uxguide/ctrl-status-bars)). Microsoft explicitly cites Paint's selection-size display as a contextual-information example, which is the same pattern Word uses for selection word counts ([S17](https://learn.microsoft.com/en-us/windows/win32/uxguide/ctrl-status-bars), [S10](https://support.microsoft.com/en-us/word/training/show-word-count)).

---

## 3. Selection model

### 3.1 Selection drives contextual commands

Microsoft's ribbon guidance says to "use context menus and mini-toolbars for in-place, contextual commands" and to put frequently used general contextual commands there to avoid tab switching ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)). In Word, the keyboard shortcuts reference confirms selection-dependent UI: additional ribbon tabs "might appear depending on your selection in the document" ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). The status bar also reacts to selection with a partial word count ([S10](https://support.microsoft.com/en-us/word/training/show-word-count)).

### 3.2 Mini toolbar

Official behavior: **when text is selected with the mouse, the Mini toolbar appears**, offering font, alignment, text color, indenting, and bullets; select the text, then click an option; **moving the mouse elsewhere makes it disappear so it doesn't get in the way**; its options **cannot be customized**; and it can be turned off via **File → Options → General → User interface options → "Show Mini Toolbar on selection"** ([S5](https://support.microsoft.com/en-us/word/use-the-mini-toolbar-to-format-text)). Microsoft's ribbon guide depicts the mini toolbar together with the context menu as the canonical in-place command pattern ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

### 3.3 Right-click context menu

Word exposes the context menu through **Shift+F10** or the Windows Menu key ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)); **Ctrl+Shift+F10** shows the tooltip for the ribbon element in focus, while **Alt+Shift+F10** shows available-action messages such as for pasted text or an AutoCorrect change ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). In reading workflows, Word's documented right-click actions include **New Comment**, **Copy**, **Translate**, and **Highlight** on selected content ([S6](https://support.microsoft.com/en-us/word/read-documents-in-word)). The Navigation pane also uses right-click on a heading to change its level or add a heading ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)).

Microsoft's keyboard guidance notes an important exception for context menus: shortcut-key assignments are documented in tooltips and Help but **not displayed inside context menus**, because those menus are optimized for efficiency ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)).

---

## 4. Navigation pane

Microsoft's official description: "To go to a page or a heading in a Word document without scrolling, use the Navigation pane." It opens with **Ctrl+F** or **View → Navigation Pane**; this content applies to Word for Windows, and Microsoft states behavior differs in Word for Mac and Word for the web ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)). Its three operational modes are ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)):

- **Browse by headings** — headings appear only if heading styles were applied; headings inside tables, text boxes, headers, or footers are excluded; clicking a heading in the pane navigates; an arrow shows/hides subheadings; scrolling the document highlights the current heading in the pane; "Jump to the beginning" returns to the top ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)).
- **Browse by page** — select **Pages**, then click a thumbnail to go to that page; the current page is highlighted while scrolling ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)).
- **Search results** — type in the search box at the top of the pane, select a result to jump to it, or step through results with up/down arrows ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)).

It is also an **editing surface**, not only a viewer: drag a heading in the pane to move that part of the document; right-click a heading to change its level or add a heading; protected regions can prevent dragging beyond the last protected region ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)). The keyboard reference separately documents **Ctrl+F** for the Navigation pane and **Ctrl+G** for the Go To dialog ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).

---

## 5. Keyboard interaction

### 5.1 Two distinct mechanisms: access keys and shortcut keys

Microsoft's UX guidance defines the distinction precisely: **access keys** use Alt plus an alphanumeric key, exist for accessibility, are assigned to all menus and most dialog controls, are not meant to be memorized, are shown in the UI (underlined, or revealed on Alt), have effect only in the current window, and are localized; **shortcut keys** primarily use Ctrl and function keys, serve efficiency for advanced users, are assigned only to the most common commands, are meant to be memorized, are documented in menus/tooltips/Help, work program-wide, must be consistent, and are not localized ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)). Microsoft adds: "designing for the keyboard boils down to providing well-designed keyboard navigation, access keys for accessibility, and shortcut keys for advanced users," and "don't make a shortcut key the only way to perform a task" ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)).

Microsoft's terminology note is explicit: in technical documentation say "access keys" and "shortcut keys," not "accelerator," "mnemonic," or "hot keys"; elsewhere say "keyboard shortcut" ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)).

### 5.2 Alt KeyTips in Word

Pressing **Alt** in Word displays ribbon shortcuts called **Key Tips**; combining the displayed letters with Alt forms **Access Keys** — e.g., **Alt+H** opens Home, **Alt+Q** moves to Search/Tell Me, **Alt+F** opens the File/Backstage page ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). Pressing Alt again shows Key Tips for the selected tab ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). **F10** toggles KeyTips on/off ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). Word's tab access keys include Alt+N (Insert), Alt+G (Design), Alt+P (Layout), Alt+S (References), Alt+M (Mailings), Alt+R (Review), Alt+W (View), Alt+L (Developer) ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). Older Alt-menu sequences still work in newer Office if the full sequence is known, with a notification explaining that an earlier-version access key was used ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).

Microsoft's ribbon guidance specifies the keytip algorithm: three steps (Alt → tab/Application/QAT character → one or two letters for the command), two-character keys permitted, unique keys within a tab (reusable across tabs), `F` for the Application button, `H` for Home, numeric keys for QAT and recent files, single letters for menus, two letters for least-frequent commands and dialog launchers, and J/Y/Z reserved for contextual tabs, unassigned keytips, and pop-up groups ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

### 5.3 Keyboard navigation inside the ribbon and document

Word documents these operations ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)): Alt or F10 activates the ribbon access keys; Tab/Shift+Tab moves among commands; Ctrl+Left/Right moves between command groupings; arrow keys move among items; Spacebar or Enter activates the focused button; Down arrow opens a command list; Alt+Down opens a button menu; Ctrl+F1 expands/collapses the ribbon; Shift+F10 opens the context menu; F6 cycles document/task pane/status bar/ribbon; Alt+F6 returns from supporting dialogs to the document where supported.

Text selection is fully keyboard-driven: Shift+arrows, Ctrl+Shift+arrows for words/paragraphs, Shift+Home/End, Ctrl+Shift+Home/End, Ctrl+A, and F8 extend-selection mode with Shift+F8 to reduce ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). Microsoft's general keyboard guidance adds the underlying rules: tab stops on all interactive controls, tab order following reading order with frequent controls earlier, arrow-key movement within groups, a single default button activated by Enter, Esc cancelling/closing, and focus always visible ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)).

### 5.4 Customization and accessibility rationale

Word lets users assign or remove shortcuts for a command, macro, font, style, or symbol via **File → Options → Customize Ribbon → Customize**, beginning shortcuts with Ctrl or a function key, checking **Current keys** for conflicts, choosing whether to save to the document or a template, and resetting with **Reset All**; the whole flow is also documented keyboard-only, starting with **Alt+F, T** ([S14](https://support.microsoft.com/en-us/word/customize-keyboard-shortcuts)). Microsoft states the accessibility rationale directly: shortcuts "may help you work more efficiently" and "for people with mobility or vision disabilities, keyboard shortcuts can be easier than using a touchscreen, and are a helpful alternative to using a mouse" ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).

---

## 6. Auto-hide / collapsing the ribbon

Microsoft's design guidance: select the leftmost (Home) tab at startup and do not persist the last-selected tab; show the ribbon expanded on first launch because starting minimized makes commands less efficient and can be disorienting; but **persist the minimized/expanded state across program instances** ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).

The current Microsoft Support article lists the live actions ([S2](https://support.microsoft.com/en-us/office/customize-the-ribbon-in-office-00f24ca7-6021-48d3-9514-a31a460ecb31)):

- Toggle collapse/expand by **double-clicking any ribbon tab**.
- **Right-click a ribbon tab → Collapse the ribbon** (labeled "Expand the ribbon" in the opposite state in the article's screenshots).
- **Right-click Ribbon display options** at the lower right of the ribbon → Collapse the ribbon.
- **Ctrl+F1** (also listed in the Word shortcut reference as "Expand or collapse the ribbon" and as Ctrl+F1 = show/hide the ribbon) ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).
- If no tabs are visible, the app is in **Full-screen mode**; selecting **More** at the top right temporarily restores the ribbon, and a different state must be chosen from **Ribbon Display Options** to keep it displayed ([S2](https://support.microsoft.com/en-us/office/customize-the-ribbon-in-office-00f24ca7-6021-48d3-9514-a31a460ecb31)).

A related but distinct behavior is Read Mode, which hides writing tools and menus to maximize page space and is toggled via View → Read Mode / View → Edit Document ([S6](https://support.microsoft.com/en-us/word/read-documents-in-word)).

---

## 7. Dialogs: modal vs modeless for deeper settings

### 7.1 Definitions

Microsoft's formal Win32 definition: a **modal dialog box** "requires the user to supply information or cancel the dialog box before allowing the application to continue," while a **modeless dialog box** "allows the user to supply information and return to the previous task without closing the dialog box." Microsoft gives word-processing text search as its example of a modeless dialog that stays on screen while the user returns to work and reuses or changes the search ([S16](https://learn.microsoft.com/en-us/windows/win32/dlgbox/about-dialog-boxes)). The UX guidance restates this in design terms: modal dialogs "require users to complete and close before continuing with the owner window" and suit "critical or infrequent, one-off tasks"; modeless dialogs "allow users to switch between the dialog box and the owner window as desired" and suit "frequent, repetitive, on-going tasks" ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box)).

Modal dialogs disable the owner window so it cannot be activated until the dialog is destroyed; modeless dialogs do not disable the owner and remain above it in Z order ([S16](https://learn.microsoft.com/en-us/windows/win32/dlgbox/about-dialog-boxes)). A message box is always modal ([S16](https://learn.microsoft.com/en-us/windows/win32/dlgbox/about-dialog-boxes)).

### 7.2 Usage rules Microsoft gives

- Modal: use for critical/infrequent one-off tasks and a **delayed commit model** — changes take effect only when explicitly committed ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box)).
- Modeless: use for frequent/repetitive/ongoing tasks with an **immediate commit model**, an explicit **Close** button, and consider making them dockable; Microsoft notes that some modeless dialogs in Microsoft Office are dockable ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box)).
- Don't use scrollable dialogs; use progressive disclosure or tabs instead. Don't put a menu bar or status bar in a dialog ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box)).
- Center dialogs over the owner; if contextual, place near the launching object but offset so the object is not covered; persist size/location/state for redisplay ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box)).
- Assign initial focus to the most likely first control; tab order follows reading order with frequent controls earlier; **Esc always closes**; Enter activates the default button; OK/Cancel/Close need no access keys because Enter/Esc serve them; commit buttons are right-aligned in one row in the order OK/Do-it/Yes, No/Don't-do-it, Cancel, Apply, Help ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box), [S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)).
- Don't use Apply except in property sheets/control panels; don't disable Cancel ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box)).
- If the dialog would interrupt flow, prefer in-place UI such as a task pane or progressive disclosure; Microsoft explicitly says task panes are "like a dialog box, except that it is presented within a window pane" and have "a more direct, contextual feel" ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box)).

### 7.3 Word's concrete dialog patterns

- **Paragraph dialog** (infrequent, deeper settings): General (alignment, outline level, collapsed by default), Indentation (left/right, first line/hanging, mirror indents), and Spacing (before/after, line spacing options Single/1.5/Double/At least/Exactly/Multiple, "Don't add space between paragraphs"), with a **Preview** at the bottom and **Set as Default** ([S12](https://support.microsoft.com/en-us/word/adjust-indents-and-spacing)). Its launcher lives in the Home tab's Paragraph group ([S12](https://support.microsoft.com/en-us/word/adjust-indents-and-spacing), [S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
- **Page Setup dialog** (deeper page settings): reached via Layout → Margins → Custom Margins; changing margins in a multi-section document applies only to the current section ([S13](https://support.microsoft.com/en-us/word/create-custom-margins)).
- **Backstage / Options as an alternative**: Word exposes global settings through **File → Options → Display** (page display, formatting marks, printing options) and **File → Options → Customize Ribbon** ([S8](https://support.microsoft.com/en-us/word/word-options-display), [S14](https://support.microsoft.com/en-us/word/customize-keyboard-shortcuts)); Microsoft's ribbon model assigns file-level commands to the Application button/Backstage rather than the ribbon tabs ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons), [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).

---

## 8. Design principles applicable to a web-based Arabic RTL document editor

These are concrete patterns, not generic advice. Each item states the pattern, the implementation consequence, and the Microsoft source it derives from. Items marked **Adaptation** are explicit RTL/web inferences from cited Microsoft principles, not claims that Microsoft states them verbatim.

### 8.1 Command architecture — tabs and groups by task

1. Ship a **fixed set of at most seven task-named tabs**, with a first "الرئيسية" (Home) tab holding the most frequent commands; do **not** persist the last-selected tab across sessions, and start with the ribbon expanded ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
2. Model the tab set on Microsoft's standard mapping, localized: الرئيسية (Home), الإدراج (Insert), التخطيط (Page layout), المراجعة (Review), العرض (View); add contextual tabs only for selected object types ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
3. Each tab gets **labeled groups of roughly 3–5 commands** — e.g., "الحافظة" (Clipboard)، "الخط" (Font)، "الفقرة" (Paragraph)، "التحرير" (Editing) on Home; "طرق العرض" (Document views)، "إظهار/إخفاء" (Show/hide)، "التكبير" (Zoom)، "النافذة" (Window) on View. Avoid generic group names such as "خيارات" or "متقدم," and avoid groups with 1–2 commands ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
4. **Disable unavailable commands; never hide them** — hiding shifts the layout and destroys muscle memory ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
5. Give each command **exactly one stable path**; do not duplicate a command across tabs except for a small set of high-frequency contextual commands on contextual tabs ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
6. **Adaptation (RTL):** Microsoft notes that in Western cultures groups in the center/focal area get more attention and that reading order drives placement ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)); mirror the tab strip and group order so the rightmost tab is Home and group flow runs right-to-left, while keeping the focal point (the area above the document) as the highest-value real estate for Font and Paragraph.

### 8.2 Selection-driven commands

7. On mouse text selection, show a **mini toolbar near the selection** with exactly the Microsoft-documented option set — font, alignment, text color, indenting, bullets — that **auto-dismisses when the pointer leaves**; provide a visible option in application settings to disable it, corresponding to Word's "Show Mini Toolbar on selection" ([S5](https://support.microsoft.com/en-us/word/use-the-mini-toolbar-to-format-text)).
8. Provide a **right-click context menu** with selection-relevant actions (copy, comment, formatting, translate where applicable), and make it keyboard-reachable with a dedicated key equivalent to Shift+F10 ([S6](https://support.microsoft.com/en-us/word/read-documents-in-word), [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). Do **not** print shortcut hints inside that menu ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)).
9. When a table/image/header object is selected, **surface and auto-activate a contextual tab set** with a distinct color; when the object is deselected, return focus to Home; when reselected, restore the previously used contextual tab ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
10. Push the selection-dependent count into the status bar as a **partial/total pair** that updates live, mirroring Word's selection word count ([S10](https://support.microsoft.com/en-us/word/training/show-word-count)).

### 8.3 Canvas, ruler, views, zoom, status bar

11. Default to a **page-bounded canvas** showing the sheet, margins, and headers/footers, with a display option to show/hide the white space between pages ([S7](https://support.microsoft.com/en-us/word/use-word-views-to-read-or-edit-your-document), [S8](https://support.microsoft.com/en-us/word/word-options-display)).
12. Provide a **View → Ruler** toggle and make the ruler genuinely manipulable: tab-stop type selector, click-to-set, drag-off-to-clear, and separate left/right/first-line/hanging indent handles; operators that have ruler gestures must also have numeric equivalents in a dialog ([S9](https://support.microsoft.com/en-us/word/using-the-ruler-in-word), [S12](https://support.microsoft.com/en-us/word/adjust-indents-and-spacing)).
13. Expose **four view modes** with visible selectors and keyboard equivalents matching Word's model: Read Mode, Print Layout, Outline, Draft; implement Outline as a structural view with promote/demote/move/expand-collapse and heading-level filtering ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)). Provide Read Mode as a distraction-free mode that reflows to the viewport and an explicit way back to editing ([S6](https://support.microsoft.com/en-us/word/read-documents-in-word)).
14. Implement zoom as **Ctrl+Plus / Ctrl+Minus / Ctrl+0 / Ctrl+scroll plus a status-bar slider**; if a side-to-side page-flow mode is offered, disable the zoom control in that mode and restore it in vertical flow, exactly as Word does ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2), [S11](https://support.microsoft.com/en-us/word/view-a-page-at-a-time-side-by-side-in-word)).
15. Build a status bar that shows current-window status and contextual counts in that order, keeps them **non-critical**, makes count areas clickable to open detail, gives every icon a tooltip, and supports a key that cycles focus among document / side panes / status bar / ribbon ([S17](https://learn.microsoft.com/en-us/windows/win32/uxguide/ctrl-status-bars), [S10](https://support.microsoft.com/en-us/word/training/show-word-count), [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).
16. Provide a **Formatting marks** toggle (paragraph marks, spaces, tabs, hidden text, object anchors) in Display settings, with a one-click toolbar toggle ([S8](https://support.microsoft.com/en-us/word/word-options-display)).

### 8.4 Navigation pane

17. Implement one collapsible side pane with three tabs — **Headings**, **Pages**, **Results** — opened with Ctrl+F or from the View tab ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)).
18. Populate Headings **only from applied heading styles**, and deliberately exclude headings in tables, text boxes, headers, and footers ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)).
19. Keep the pane's active item **synchronized with scroll position**, offer up/down stepping through search results, and provide a "jump to beginning" affordance ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)).
20. Make headings draggable for **document reorganization** and right-clickable for promote/demote/new heading, respecting protected regions ([S4](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word)).
21. **Adaptation (RTL):** dock the pane on the **right** side for RTL and mirror the scroll/synchronisation affordances; this follows from the source-backed requirement that keyboard tab order follow reading order ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)) and from Word's own left/right-view pairing ([S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)), not from an explicit Microsoft RTL rule.

### 8.5 Keyboard layer

22. Provide a two-tier keyboard system: **Alt-triggered Key Tips** (one or two characters, revealed on demand, unique within a tab) for accessibility, and **Ctrl/function-key shortcuts** for frequent commands for power users ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons), [S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard), [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).
23. **Adaptation (Arabic):** assign access-key letters against the localized Arabic label using Microsoft's allocation rules — early character preferred, distinctive consonant/vowel, wide characters preferred, avoid thin/descender characters, reserve letters for contextual tabs and pop-up groups — and accept that access keys are localized while shortcut keys are not ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons), [S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)). Consider adding Latin-character aliases for bilingual users as a local design decision, labeled as such rather than sourced.
24. Never make a shortcut the only route to a command; every command must also be clickable and reachable by Tab/arrow/access key ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard)).
25. Document shortcuts in **command tooltips and a single Help page**, but not inside context menus; provide a customization UI that detects conflicts and can reset all assignments ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard), [S14](https://support.microsoft.com/en-us/word/customize-keyboard-shortcuts)).
26. Implement standard dialog/task keyboard contracts: initial focus on the most likely control, focus ring always visible, Tab in reading order, Enter = default button, Esc = close/cancel, Ctrl+F1 = ribbon toggle, F6-like pane cycling ([S18](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard), [S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box), [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).

### 8.6 Dialogs and deep settings

27. Use a **modal dialog with delayed commit** for infrequent, one-off settings: a Paragraph dialog (General/Indents/Spacing with live preview and "Set as default") and a Page Setup dialog (margins, orientation, section scope) ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box), [S12](https://support.microsoft.com/en-us/word/adjust-indents-and-spacing), [S13](https://support.microsoft.com/en-us/word/create-custom-margins)).
28. Use a **modeless, immediately-committed panel** for repeated find/replace-style work, with an explicit Close button and the ability to keep working in the document while it stays open ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box), [S16](https://learn.microsoft.com/en-us/windows/win32/dlgbox/about-dialog-boxes)).
29. Put **commonly changed settings directly on the ribbon/group** and reserve launchers for the rest — this is Microsoft's explicit rule for when a dialog launcher is legitimate ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
30. Enforce dialog ergonomics: no scrollbars in normal use (use tabs/progressive disclosure), centered over the owner, contextual dialogs offset from the triggering object, right-aligned commit row in OK/No/Cancel/Apply order, Cancel never disabled, Esc always closes, no Apply outside property sheets, and persisted position/size where sensible ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box)).
31. Prefer a **docked task pane over a dialog** for settings users adjust repeatedly while looking at the document, because Microsoft describes task panes as more direct and contextual than dialogs ([S15](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-dialog-box)).

### 8.7 Ribbon auto-hide and focus modes

32. Offer four collapse/expand routes: double-click a tab, right-click a tab → collapse, a Ribbon Display Options control, and Ctrl+F1; add a distinct full-screen/focus state with a temporary "More" affordance to reveal the ribbon ([S2](https://support.microsoft.com/en-us/office/customize-the-ribbon-in-office-00f24ca7-6021-48d3-9514-a31a460ecb31), [S3](https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2)).
33. Start expanded, select Home at startup, but **persist the user's collapsed/expanded choice** across reloads — do not persist the last selected tab ([S1](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)).
34. Implement a distraction-free reading mode that hides authoring tools, reflows pages, and has an explicit "Edit Document" exit, while accepting that some zoom/edit actions are intentionally limited there ([S6](https://support.microsoft.com/en-us/word/read-documents-in-word)).

---

### Closing note on evidence quality

The strongest sources for this report are Microsoft's own UX guidelines on Microsoft Learn (ribbon anatomy, keyboard, status bars, dialogs) and Microsoft Support's task articles for Word (Navigation pane, mini toolbar, ruler, views, word count, keyboard shortcuts, ribbon customization, Paragraph/Page Setup dialogs). All URLs above resolve to official Microsoft domains. The one deliberate omission — a current official definition of Web Layout — is recorded in §2.2 rather than inferred from non-primary material.
