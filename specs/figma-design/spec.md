# Technical Specification: Figma design

Source behaviour: `specs/figma-design/figma-design.feature`
Design source: Figma Community file "Task management & to-do list app" (file key `az4ZycB30EKdU5BM5wVlQY`, node `1:87`, frames: let's start, home, today's tasks, add project). Builds on `specs/start/spec.md` and `specs/calendar-view/spec.md`.

## 1. Scope

A visual restyle only. **No behaviour, data model, markup structure or storage change.** We take the design's colours, typography, radii, shadows and component look. We do not take its mobile layout, its illustrations, its avatar or its project/progress screens (not part of this app).

- Stack unchanged: plain CSS in `css/styles.css` (custom properties), no build step, no dependencies, no CDNs.
- Out of scope: new screens (splash, dashboard, progress ring, bottom navigation), dark mode, icons, images.

## 2. Design tokens (extracted from the Figma file)

| Token | Value | Use in Figma |
|---|---|---|
| `--primary` | `#5f33e1` | buttons, active tab, highlights |
| `--primary-light` | `#ab94ff` | secondary accents |
| `--primary-tint` | `#eee9ff` | tinted backgrounds, selected state |
| `--accent` | `#0f766e` | teal, the "New task" button (not from Figma; chosen on request) |
| `--bg` | `#f4f0ff` | page background (lavender, from the presentation frames) |
| `--surface` | `#ffffff` | cards |
| `--text` | `#24252c` | headings and body text |
| `--muted` | `#6e6a7c` | secondary text |
| `--danger` | `#b91c1c` (kept) | destructive action; the design has no red |
| `--radius` | `15px` | cards and inputs (most common radius) |
| `--radius-sm` | `14px` | buttons |
| `--radius-pill` | `999px` | badges, tabs (design uses 57px) |
| `--border` | `#e3dff2` | soft card borders (decorative) |
| `--field-border` | `#857fa0` | input, textarea and select borders (3.79:1 on white; the design's soft border would be 1.30:1) |
| `--shadow` | `0 4px 32px rgba(0,0,0,0.04)` | card shadow |
| `--shadow-primary` | `0 6px 6px rgba(95,51,225,0.35)` | primary button |

### Typography
Design fonts: **Lexend Deca** (body, labels, buttons; 400/600) and **Manrope** (display headings; 700/800). The app must not load fonts from a CDN. Font stack: `"Lexend Deca", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` (used if installed, otherwise the system font). Self-hosting the font files is an open decision (see review notes).
Sizes: body 14px, small 11px, section headings 19px/600, page title 24px/600.

### Status colours
Backgrounds are light tints from the design; text colours are **darkened from the design** (`#0087ff`, `#ff7d53`) because the originals fail WCAG AA (4.5:1) on their tinted backgrounds. Ratios are verified during the build.

| Status | Class | Background | Text |
|---|---|---|---|
| To Do | `todo` | `#e1f0ff` | `#0057b8` |
| In Progress | `in-progress` | `#ffe9e2` | `#b3401c` |
| Done | `done` | `#eee9ff` | `#5f33e1` |

Applies to the list badge, the calendar chip and the calendar legend. Story points badge: `--primary-tint` background, `--primary` text.

## 3. Component mapping

| Component | Change |
|---|---|
| Page | background `--bg`, text `--text`, font stack above |
| Header | solid `--primary`, white title, no change in markup |
| Panels / cards, dialogs | white, radius 15px, `--shadow`, no hard border |
| Buttons | `.btn` radius 14px; `.btn.primary` purple with `--shadow-primary`, except the toolbar "New task" button, which is teal (`--accent` `#0f766e`, white text, 5.5:1 contrast, `--shadow-accent`); view switcher active state = primary, inactive = white with primary text |
| Inputs, textarea, select | radius 14px, border `--field-border`, purple focus ring (`--primary`) |
| Task row | white card, radius 15px; selected = `--primary-tint` with primary border |
| Badges and chips | pill shaped, status colours above |
| Calendar | today's cell `--primary-tint` with primary border; selected chip outlined in `--primary` |
| Dialog backdrop | unchanged (dark translucent) |

## 4. Scenario mapping

| Feature scenario | Implementation |
|---|---|
| The New task button is teal | `#new-task-btn` background is `--accent` (`rgb(15, 118, 110)`); other `.btn.primary` buttons stay `--primary` |
| Status badges in the task list are colour-coded | `.badge.todo / .in-progress / .done` use the status table above |

The existing "Tasks are colour-coded by status" scenario in `specs/calendar-view/calendar-view.feature` stays; its expected colours in `tests/e2e/steps.js` change to the new status backgrounds.

## 5. Non-functional

- Accessibility: all text/background pairs meet WCAG AA (4.5:1 for text, 3:1 for large text and UI borders); visible focus styles kept; colour is never the only status cue (unchanged).
- Responsive layout unchanged (two columns at >= 768px).
- No external requests; `css/styles.css` stays the only stylesheet.

## 6. Attribution
The file is a Figma Community resource. Only colours, type scale, radii and shadows are reused; no images, illustrations or logos are copied. Check the licence on the file's Community page and credit the author if it requires attribution.
