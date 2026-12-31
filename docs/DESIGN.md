# Lexora Design System

> The visual source of truth. Values live in `src/styles/tokens.css` and `src/styles/typography.css`; this document explains them. The live reference is the `/design-system` route.
>
> **Status:** v0.3 — design language v0.2 plus the learning components and screen patterns of the Phase 1 prototype. Sections marked _Planned_ describe intent; they are specified fully when built.

---

## 1. Identity

Lexora should feel like a **calm, precise study desk**: warm paper, dark ink, well-set type, and colour only where it means something. It is a productivity tool for language, not a course and not a game.

| We are                                       | We are not                         |
| -------------------------------------------- | ---------------------------------- |
| Minimal, warm, precise                       | Gamified, cartoonish, loud         |
| Structured, quiet, dense where useful        | Dashboard-cluttered                |
| Typographic, with colour used as information | Gradient-heavy, glassy, decorative |
| Premium through restraint                    | Premium through effects            |

### Signatures

What makes Lexora recognisable:

1. **Serif means language.** Every interface surface uses Inter, and hierarchy comes from weight. Newsreader appears **only** for English being learned: terms, example sentences, the term heading on a detail page. When a learner sees serif, they are looking at language to study.
2. **Category colour.** Seven soft tints identify the _kind_ of language (vocabulary, synonym, preposition, collocation, linker, pattern, expression). Nothing else in the interface is colourful, except the series inside an IELTS Task 1 chart (§3.8).
3. **The highlighter.** Target terms inside examples are marked with a soft lemon highlighter, the way a student marks a text. The same tint may fill one emphasis panel per view, and is used for nothing else.
4. **Charcoal acts, ink guides.** Primary actions are charcoal. One muted indigo, "ink", marks links, focus, selection and the active state.

---

## 2. Reference translation

The material in `/design-references` was studied for its underlying decisions, not its appearance. Each principle below is restated in Lexora's terms.

| Principle                    | Observed in the reference                                                                             | Lexora translation                                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Hierarchy by weight          | One sans everywhere; 600 headings / 500 controls / 400 body; tight display leading, negative tracking | Inter 600 for every interface heading, −1% to −2.5% tracking at large sizes. The serif is reserved for language (§4). |
| Surface hierarchy            | White canvas, warm-grey recessed surface, three hairline weights                                      | Warm off-white canvas, white raised surfaces, recessed wells. `border-subtle` / `border` / `border-strong`.           |
| Flat by default              | Cards rest on a hairline; shadows only for lifted things                                              | No resting shadow on cards, tiles or inputs. Shadow means lifted: hover, menus, dialogs (§7).                         |
| Sober geometry               | 8px rectangular buttons, 12px cards; pills only for tabs and status                                   | Radius 4 / 6 / 8 / 12 / 16 (§6). `rounded-full` only for filter chips, status pills, avatars.                         |
| Two densities                | Comfortable 44px marketing controls; compact product chrome                                           | 28–30px chrome, 36px buttons, 40px inputs, 44px forms and mobile, 56px hero search (§5.2).                            |
| Search as a surface          | Recessed search pill on a hairline; strong focus edge                                                 | A recessed **SearchTrigger** that opens the palette, and a raised **hero SearchField** for the Finder (§9.3).         |
| Pills switch, lines navigate | Pill tabs with a dark active fill; underline tabs for sections                                        | **FilterChip** for category filters, underline tabs for detail sections, a segmented control for binary views (§9.5). |
| Tint as meaning              | Pastel tints echo product properties; one bold tint for emphasis                                      | Tints belong to language categories. The highlighter is the single emphasis tint (§3.5).                              |
| Content rhythm               | Eyebrow → headline → muted subtitle → actions → tiles; generous section spacing                       | The PageHeader pattern; 48 / 64 / 96 section rhythm; descriptions capped near 60 characters (§5.3).                   |
| Tables                       | Uppercase micro headers, soft row dividers                                                            | Overline headers, `border-subtle` rows, 44px rows, tabular numbers (§9.9).                                            |
| Interaction states           | Pressed deepens colour; disabled = hairline fill + muted text                                         | Pressed deepens the fill and shifts 1px. Disabled = recessed fill + `disabled-foreground`, never faded opacity.       |

**Deliberately not adopted:**

- **A brand-coloured primary button.** Lexora acts in charcoal so colour stays informational.
- **Dark hero bands, illustrations, decorative scatter.** Calm matters more than atmosphere for exam preparation.
- **Saturated solid badges.** Status uses soft fills; the only solid status is a neutral charcoal "Due".
- **Deep drop shadows.** The strongest shadow (`shadow-lg`) is reserved for dialogs and the palette.
- **Any reference branding, naming or typeface.**

---

## 3. Colour

All text pairs meet **WCAG 2.1 AA** (≥ 4.5:1) and form-control edges meet ≥ 3:1, in both themes (`src/styles/tokens.test.ts`). The `/design-system` page computes every ratio live from the tokens. Re-check whenever a value changes.

### 3.1 Surfaces

| Token                     | Utility         | Value     | Use                                         |
| ------------------------- | --------------- | --------- | ------------------------------------------- |
| `--background`            | `bg-background` | `#FAF9F6` | Canvas: the page                            |
| `--card` / `--popover`    | `bg-card`       | `#FFFFFF` | Raised: cards, inputs, menus, dialogs       |
| `--sidebar`               | `bg-sidebar`    | `#F6F4F0` | Sidebar, a half-step below the canvas       |
| `--muted` / `--secondary` | `bg-muted`      | `#F3F1EC` | Recessed: wells, search pill, pattern chips |
| `--accent`                | `bg-accent`     | `#EFECE6` | Hover and selected rows (shadcn's "accent") |

The model: **canvas → raised (white) → recessed (muted)**. Something you type into or act on is raised; something you look into is recessed.

### 3.2 Text

| Token                   | Utility                    | Value     | Use                                              |
| ----------------------- | -------------------------- | --------- | ------------------------------------------------ |
| `--foreground`          | `text-foreground`          | `#1F1E1B` | Primary text, headings (15.8:1 on canvas)        |
| `--muted-foreground`    | `text-muted-foreground`    | `#5F5C55` | Secondary text, descriptions                     |
| `--subtle-foreground`   | `text-subtle-foreground`   | `#6B675F` | Metadata, placeholders, eyebrows (AA on `muted`) |
| `--disabled-foreground` | `text-disabled-foreground` | `#A39E94` | Disabled controls only (exempt from minimums)    |

Never make lighter text with opacity.

### 3.3 Lines

| Token             | Utility                | Value     | Use                                       |
| ----------------- | ---------------------- | --------- | ----------------------------------------- |
| `--border-subtle` | `border-border-subtle` | `#EFECE6` | Inner dividers, table rows                |
| `--border`        | `border-border`        | `#E7E4DD` | Card edges, section dividers              |
| `--border-strong` | `border-border-strong` | `#D5D0C6` | Outline buttons, table heads, hover edges |
| `--input`         | `border-input`         | `#908B82` | Form-control edges (3:1, WCAG 1.4.11)     |

### 3.4 Brand

| Token          | Utility               | Value     | Use                                       |
| -------------- | --------------------- | --------- | ----------------------------------------- |
| `--primary`    | `bg-primary`          | `#1F1E1B` | Primary action (charcoal)                 |
| `--ink`        | `text-ink` / `bg-ink` | `#4450A8` | Links, focus ring, active nav icon, saved |
| `--ink-strong` | `text-ink-strong`     | `#3A4596` | Ink text on `ink-soft`                    |
| `--ink-soft`   | `bg-ink-soft`         | `#ECEEF8` | Selection, "New" status, ink badges       |
| `--ring`       | `ring-ring`           | = ink     | Focus rings                               |

### 3.5 Emphasis: the highlighter

| Token                    | Utility                     | Value     | Use                                                  |
| ------------------------ | --------------------------- | --------- | ---------------------------------------------------- |
| `--highlight`            | `bg-highlight`              | `#F9EAA0` | Target term in examples; one emphasis panel per view |
| `--highlight-foreground` | `text-highlight-foreground` | `#1F1E1B` | Text on the highlighter (13.7:1)                     |

Rules: the highlighter is never a category, never feedback, and appears as a panel at most once per view (for example "Today's focus").

### 3.6 Feedback

Always pair feedback colour with an **icon and words**.

| Tone    | Text token          | Surface token            | Use                                     |
| ------- | ------------------- | ------------------------ | --------------------------------------- |
| Success | `success` `#2D6A3E` | `success-soft` `#E8F3EA` | Correct answers, mastered               |
| Warning | `warning` `#7F5409` | `warning-soft` `#FBF1DC` | Repetition, register mismatch, learning |
| Danger  | `danger` `#A3322A`  | `danger-soft` `#FAE9E7`  | Incorrect, errors, destructive buttons  |
| Info    | `info` `#3A4596`    | `info-soft` `#ECEEF8`    | Neutral notes                           |

### 3.7 Language categories

Each category is a triplet: `cat-{name}` (text), `cat-{name}-soft` (fill), `cat-{name}-line` (border). Use them through `CategoryBadge`, `FilterChip` and `Tile`; don't apply them ad hoc.

| Category    | Text      | Soft      | Line      | Character  |
| ----------- | --------- | --------- | --------- | ---------- |
| vocabulary  | `#3C4757` | `#ECEEF1` | `#D7DBE1` | Slate      |
| synonym     | `#2E5B39` | `#EAF2EA` | `#CFE0CF` | Sage       |
| preposition | `#235878` | `#E5EFF6` | `#C8DCEA` | Sky        |
| collocation | `#5A3F8E` | `#EFEBF7` | `#DAD1EC` | Lavender   |
| linker      | `#73500F` | `#F7EEDB` | `#EADBB7` | Sand       |
| pattern     | `#8C3345` | `#F8E8EB` | `#EBCDD3` | Rose       |
| expression  | `#874223` | `#F8EBE3` | `#EDD3C3` | Terracotta |

Rules:

- Category colour identifies **kind**, never quality or correctness. Feedback colours do that.
- The label is always visible, so colour is never the only signal.
- Register (formal / neutral / informal) and skill (writing / speaking) are **neutral** tags so they never compete with category colour.

### 3.8 Charts

Six colours for the series of an IELTS Task 1 chart, or the segments of a pie (`lexora/task-one-visual`, §9.16), taken in order. Category colours aren't reused, because they would say that a series is a kind of language.

| Token       | Value     | On card / canvas / muted | Line: marker and stroke    | Bar fill         |
| ----------- | --------- | ------------------------ | -------------------------- | ---------------- |
| `--chart-1` | `#4450A8` | 7.10 / 6.74 / 6.29       | circle, solid              | solid            |
| `--chart-2` | `#C2682E` | 3.95 / 3.75 / 3.50       | square, dashed             | diagonal hatch   |
| `--chart-3` | `#14776B` | 5.41 / 5.14 / 4.79       | triangle, short dashes     | outline only     |
| `--chart-4` | `#8A2F4C` | 8.10 / 7.70 / 7.18       | diamond, dash and dot      | dots             |
| `--chart-5` | `#8578A8` | 4.00 / 3.80 / 3.54       | hollow circle, solid       | horizontal lines |
| `--chart-6` | `#2B2A27` | 14.35 / 13.63 / 12.71    | hollow square, wide dashes | — (five at most) |

Rules:

- For marks only (`fill-chart-1`, `stroke-chart-1`), never for text: 2 and 5 are above 3:1 but below 4.5:1.
- Colour never stands alone. A series also has its own marker and dash, or its own fill pattern, in the chart and in its key. A pie's segment has a letter instead, beside its slice and in the key, because a pattern can't be made out in a thin slice. Some pairs look alike to people with colour blindness, so this isn't optional.
- A pie can have eight segments. The seventh and eighth repeat `chart-1` and `chart-2` with a diagonal hatch; the other slices are solid.
- Only inside Task 1 charts. Progress and statistics stay in ink and neutrals.

**Maps.** Three tints for the areas on a Task 1 map (§9.16). Names are printed on them in `foreground`, at 7:1 or better in both themes.

| Token         | Light     | Dark      | For                       |
| ------------- | --------- | --------- | ------------------------- |
| `--map-green` | `#DCEAD6` | `#2F4030` | Parks, fields and woods   |
| `--map-water` | `#D3E4F0` | `#24394B` | Rivers, lakes and the sea |
| `--map-road`  | `#E0DBD0` | `#47443D` | Roads, paths and railways |

### 3.9 Dark mode

Every token has a second value under `.dark` in `tokens.css`; components are the same in both themes and never use `dark:`. `src/styles/tokens.test.ts` checks that both themes have every token and that every pair in use meets its minimum in both. Sections 3.1–3.8 give the light values; these are the dark ones.

It is the same desk with the lamp turned down: warm near-black, never pure black, and text that is off-white, never pure white. The model holds: **canvas → raised (lighter) → recessed (darker)**. Three things turn round:

- **Hover and selected rows are lighter** than the canvas (`accent`), not darker.
- **What acts is light.** Primary buttons and tooltips are off-white with dark text, and ink becomes a pale indigo with dark text on it. Where this document says "charcoal", read `primary`; where it says "white" for a card or menu, read `card` or `popover`.
- **The highlighter is a deep amber with light text**, because a lemon panel would be the brightest thing on the page.

| Group       | Dark values                                                                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surfaces    | background `#1B1A18` · card `#242320` · popover `#2B2A26` · sidebar `#171614` · muted `#141312` · accent `#33312D`                                    |
| Text        | foreground `#ECE9E2` · muted `#B5B0A6` · subtle `#A39E94` · disabled `#6F6B63`                                                                        |
| Lines       | subtle `#2D2B28` · default `#383632` · strong `#4A4740` · input `#7F7A71`                                                                             |
| Brand       | primary `#ECE9E2` · primary text `#1B1A18` · ink and ring `#A3AEF0` · ink text `#191A2B` · ink-strong `#BCC4F6` · ink-soft `#2A2D47`                  |
| Highlighter | `#4D4215` with `#F7EDC4` text                                                                                                                         |
| Feedback    | success `#8CCB9B` on `#1F3225` · warning `#E0B568` on `#392C12` · danger `#F29C93` on `#42221F` · info `#BCC4F6` on `#2A2D47` · destructive `#F0958B` |

| Category    | Text      | Soft      | Line      |
| ----------- | --------- | --------- | --------- |
| vocabulary  | `#BCC6D5` | `#2B3039` | `#414957` |
| synonym     | `#9FCFAB` | `#22332A` | `#35503F` |
| preposition | `#93C5E4` | `#1D3240` | `#2D4D62` |
| collocation | `#C7B2EE` | `#322A45` | `#4C4068` |
| linker      | `#DFBD76` | `#382D15` | `#564620` |
| pattern     | `#ECA3B2` | `#42252C` | `#653943` |
| expression  | `#EBA987` | `#40291D` | `#623F2C` |

| Chart token | Dark value | On card / canvas / muted |
| ----------- | ---------- | ------------------------ |
| `--chart-1` | `#97A3EE`  | 6.58 / 7.28 / 7.77       |
| `--chart-2` | `#E0894F`  | 5.88 / 6.51 / 6.95       |
| `--chart-3` | `#4FB5A6`  | 6.36 / 7.03 / 7.50       |
| `--chart-4` | `#DD7F9C`  | 5.68 / 6.29 / 6.71       |
| `--chart-5` | `#A99CCB`  | 6.21 / 6.88 / 7.34       |
| `--chart-6` | `#E4E0D7`  | 11.93 / 13.20 / 14.09    |

- **Which theme shows** is the learner's choice, made with `ThemeChoice` in Settings or in the public footer (`src/lib/theme.ts`): match the device (the default), light or dark. It is kept in the browser, applied before the first paint, and followed by every open tab. The error pages follow it too, from their first frame (DECISIONS, P17.3, names two rare exceptions).
- **Native controls** (date and select pickers, the audio player, scrollbars) follow through `color-scheme`, set beside the values.
- **On the highlighter,** use `foreground` or `muted-foreground`, never `subtle-foreground` (3.7:1 there in the dark theme).
- **Paper stays light:** the dark values are inside `@media screen`. Account emails stay light too (§10.8).
- **Adding a colour token** means adding both values, and its pairs to the test.

---

## 4. Typography

| Family             | Utility      | Role                                                         |
| ------------------ | ------------ | ------------------------------------------------------------ |
| **Inter**          | `font-sans`  | Every interface surface, including all headings              |
| **Newsreader**     | `font-serif` | **Only** English being learned: terms and example sentences  |
| **JetBrains Mono** | `font-mono`  | Structure: patterns (`responsible for + noun`), keys, counts |

All three are self-hosted via `next/font`. Inter uses `cv05` (tailed lowercase _l_) so _l / I / 1_ stay distinct.

**The rule:** hierarchy comes from **weight and size inside Inter**, not from switching fonts. A serif page title would blur the one meaning serif carries, so page titles are never serif.

### 4.1 Interface roles (Inter)

| Utility           | Size / line          | Weight | Tracking | Use                                   |
| ----------------- | -------------------- | ------ | -------- | ------------------------------------- |
| `type-display`    | 36→52 (fluid) / 1.08 | 600    | −2.5%    | Onboarding and marketing hero only    |
| `type-title`      | 26→32 (fluid) / 1.2  | 600    | −2%      | Page title, one per page              |
| `type-heading`    | 20 / 1.4             | 600    | −1%      | Section heading                       |
| `type-subheading` | 16 / 1.5             | 600    | −0.5%    | Card, group and dialog headings       |
| `type-reading`    | 16 / 1.6             | 400    | —        | Explanations, descriptions, long text |
| `type-body`       | 14 / 1.55            | 400    | —        | Interface default (set on `<body>`)   |
| `type-label`      | 14 / 1.4             | 500    | —        | Labels, nav, button text              |
| `type-caption`    | 13 / 1.4             | 400    | —        | Metadata, hints                       |
| `type-micro`      | 12 / 1.35            | 500    | —        | Badges, counts                        |
| `type-overline`   | 11 / 16, caps        | 600    | +8%      | Eyebrows, table headers (sparingly)   |
| `type-mono`       | 13 / 1.4 (JetBrains) | 400    | —        | Patterns, keys                        |

### 4.2 Language roles (Newsreader)

| Utility             | Size / line         | Weight | Use                                        |
| ------------------- | ------------------- | ------ | ------------------------------------------ |
| `type-term-display` | 32→44 (fluid) / 1.1 | 500    | The term heading of a language detail page |
| `type-term`         | 22 / 1.3            | 500    | A term in a card or list                   |
| `type-term-sm`      | 16 / 1.4            | 500    | A term in tables, palette results          |
| `type-example`      | 18 / 1.6            | 400    | Example sentences                          |

Guidelines:

- One `type-title` per page. Don't stack large headings.
- Keep descriptions at or under `max-w-prose` (about 60–65 characters) and long text at or under `max-w-reading`.
- Use sentence case everywhere except `type-overline`.
- Use curly quotes (“ ”) and real ellipses (…) in content.

---

## 5. Space, density & layout

### 5.1 Spacing

A **4px base** (Tailwind `--spacing`) with an **8px rhythm**. Preferred steps: 1, 2, 3, 4, 5, 6, 8, 10, 12, 16 (4–64px).

- Component padding: 16–24px (`p-4`–`p-6`). Card padding is 20px.
- Gaps inside groups: 8–12px. Gaps between groups: 24–48px.

### 5.2 Control heights (two densities)

| Token           | Height | Use                                                |
| --------------- | ------ | -------------------------------------------------- |
| `control-xs`    | 24px   | Inline actions                                     |
| `control-sm`    | 28px   | Toolbar buttons, filter chips (32px on mobile)     |
| `control-nav`   | 30px   | Sidebar rows                                       |
| `control-md`    | 36px   | Default buttons, segmented control, search trigger |
| `control-input` | 40px   | Default inputs, in-page search field               |
| `control-lg`    | 44px   | Auth and onboarding forms, primary CTAs, mobile    |
| `control-hero`  | 56px   | Finder hero search                                 |

Use them as `h-control-md`, `size-control-sm`, and so on. **Compact** density (24–30px) is for app chrome and repeated rows; **comfortable** density (40–44px) is for forms, primary actions and touch.

### 5.3 Section rhythm & content stack

| Token        | Value | Use                            |
| ------------ | ----- | ------------------------------ |
| `section-sm` | 48px  | Between groups inside a page   |
| `section`    | 64px  | Between page sections          |
| `section-lg` | 96px  | Onboarding and marketing bands |

Use as `py-section`, `mb-section-sm`. Every page follows the same **content stack**: optional eyebrow (overline or badge) → `type-title` → one muted `type-reading` line → actions → content.

### 5.4 Widths & breakpoints

- `max-w-reading` 42rem (long text, result lists), `max-w-page` 72rem (standard pages), `w-sidebar` 15.5rem.
- `h-pane` is the height of a sticky pane beside content that scrolls: the window less the top bar, 16px above and the page's 48px below. Pair it with `sticky top-16`. The Writing editor uses it (§10.3d). `h-pane-below-bar` is the same under a 56px bar that sticks below the top bar (the Reading attempt's timer, §10.3l). A pane that scrolls on its own is `relative`: otherwise text only a screen reader hears escapes it and makes the page longer.
- Gutters: 16px on mobile (`px-4`), 24px from `sm` (`px-6`), 32–48px inside wide content panes.
- Breakpoints are the Tailwind defaults (`sm` 640, `md` 768, `lg` 1024, `xl` 1280).

| Range    | Behaviour                                                                               |
| -------- | --------------------------------------------------------------------------------------- |
| < 768    | Single column. Sidebar becomes a sheet (_Planned_). Hero search full width. Chips wrap. |
| 768–1023 | Sidebar visible in compact layouts; single content column.                              |
| ≥ 1024   | Persistent sidebar, multi-column grids where helpful.                                   |

There must be no horizontal page scroll at any width ≥ 320px. Wide tables scroll inside their own container. The browser tests check every page at 320, 390, 430, 768, 1024, 1280 and 1440px, the public pages signed in and signed out, and name the element that reaches furthest when one doesn't fit (P17.2).

---

## 6. Radius

Rectangular, never bubbly.

| Token          | Value | Use                                       |
| -------------- | ----- | ----------------------------------------- |
| `rounded-xs`   | 4px   | Tags, category badges, kbd, inline marks  |
| `rounded-sm`   | 6px   | Nav rows, small buttons, menu items       |
| `rounded-md`   | 8px   | Buttons, inputs, menus, search trigger    |
| `rounded-lg`   | 12px  | Cards, tiles, panels                      |
| `rounded-xl`   | 16px  | Dialogs, command palette, hero search     |
| `rounded-full` | pill  | Filter chips, status badges, avatars only |

Nested corners shrink inward: an item inside a container uses a smaller radius (a `sm` item inside an `md` menu, an `md` item inside the `xl` palette).

---

## 7. Elevation

Surfaces **rest flat**. Shadow means something has been **lifted** above the page.

| Level       | Treatment                     | Use                          |
| ----------- | ----------------------------- | ---------------------------- |
| 0 · Flat    | 1px `border`, no shadow       | Resting cards, tiles, inputs |
| 1 · Hover   | `border-strong` + `shadow-sm` | Hovered card or linked tile  |
| 2 · Float   | `border` + `shadow-md`        | Menus, tooltips, popovers    |
| 3 · Overlay | `border` + `shadow-lg`        | Dialogs, command palette     |

`shadow-xs` is used only on filled buttons (primary, ink) and the active segment of a segmented control. Shadows are warm-tinted (`rgb(31 30 27 / …)`) in the light theme and black and stronger in the dark one, where a lifted surface is also lighter (`popover`); the values are `--elevation-*`. Backdrop blur is used only on the sticky page header, never as a glass effect.

---

## 8. Motion

| Token           | Utility                      | Use                      |
| --------------- | ---------------------------- | ------------------------ |
| 120ms           | `duration-120`               | Hover, press, colour     |
| 180ms           | `duration-180`               | Popovers, tabs, overlays |
| 240ms           | `duration-240`               | Dialogs, side panels     |
| `ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Everything (one curve)   |

Motion explains change and never decorates. Press feedback is a 1px shift plus a deeper fill. `prefers-reduced-motion` disables animation globally.

---

## 9. Components

Legend: ✅ built · 🔜 _Planned_ (intent only).

### 9.1 Button ✅ `ui/button`

| Variant       | Use                                                     |
| ------------- | ------------------------------------------------------- |
| `default`     | The single primary action in a view (charcoal)          |
| `ink`         | Brand-forward action, rarely (onboarding "Get started") |
| `outline`     | Secondary actions                                       |
| `secondary`   | Quiet filled actions                                    |
| `ghost`       | Toolbar, in-card and icon actions                       |
| `destructive` | Destructive confirmation only (soft danger fill)        |
| `link`        | Inline navigation in ink                                |

- **Sizes:** `xs` 24, `sm` 28, `default` 36, `lg` 44, plus `icon-xs`, `icon-sm`, `icon` and `icon-lg`. On touch screens (`pointer: coarse`) the compact sizes (`xs`, `sm`, `icon-xs`, `icon-sm`) get an invisible 4px hit area on every side, so they are 32–36px to a finger without looking bigger.
- **Text and shape:** `type-label` text, `rounded-md` (`rounded-sm` for xs/sm).
- **Icon-only buttons** need an `aria-label`.
- **States:** hover lightens or tints, press deepens and shifts 1px, focus is a 2px ink ring with a canvas offset, and disabled is a recessed fill with `disabled-foreground` (no opacity).

### 9.2 Input ✅ `ui/input`

- `default` is 40px (in-app); `size="lg"` is 44px (auth, onboarding).
- White, flat, a 3:1 `border-input` edge, `rounded-md`.
- **Focus:** ink border plus a soft ink ring.
- **Invalid:** `aria-invalid`, a danger edge, and a message linked with `aria-describedby`.
- **Disabled:** recessed fill with disabled text.
- Text is 16px on mobile (prevents iOS zoom) and 14px from `md`.
- Always pair with a visible label.

**Related:**

- **NativeSelect** (`ui/native-select`): a styled native `<select>` matching Input (40 / 44px, flat, 3:1 edge, chevron). It keeps the platform picker, which is the most accessible option on mobile. Use it for short fixed lists such as target band.
- **Textarea** (`ui/textarea`): Input's edge, focus, invalid and disabled states for longer text. `type-reading` (16px) at every width. It doesn't grow with its text: give it a height, and it scrolls inside.
- **FormField** (`lexora/form-field`): label → control → hint or error, with `aria-invalid` and `aria-describedby` wired through `fieldAria()`. Errors appear in `danger` caption text and replace the hint. A field's error clears as soon as the user edits it.

### 9.3 Search ✅

Three patterns, never mixed:

| Pattern              | Component                       | Spec                                                                                                                                                   |
| -------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Trigger** (chrome) | `lexora/search-trigger`         | A button, not an input. Recessed `bg-muted` pill, `border-subtle`, 36px, `rounded-md`, placeholder in subtle text, ⌘K hint. Opens the command palette. |
| **Hero** (Finder)    | `lexora/search-field size="lg"` | Raised white field, 56px, `rounded-xl`, `shadow-sm`, 18px text, `/` hint. Suggested queries as quiet pills below.                                      |
| **Filter** (in page) | `lexora/search-field`           | 40px, `rounded-md`. Filters the visible list.                                                                                                          |

All have an accessible label. Placeholders are prompts ("What do you want to say?"), not labels. Searching is done by the language engine on the server (Phase 3); the field only submits the query.

### 9.4 Command palette ✅ `ui/command`

- **Opening:** ⌘K / Ctrl+K or any SearchTrigger.
- **Position and size:** a third of the way down the viewport, `max-w-xl`, `rounded-xl`, `shadow-lg`.
- **Contents:** a borderless input row with a hairline below, overline group headings, the selected row in `bg-accent` (`rounded-md`), mono shortcuts right-aligned, and an optional footer hint.
- **Results:** terms appear as `type-term-sm` with category dots.

### 9.5 Tabs, segments & filter chips ✅

| Pattern               | Component                  | Use                                                                                                                                                                                                                                                                                                                                                             |
| --------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **FilterChip**        | `lexora/filter-chip`       | Multi-select filters (Finder categories). Pill, 28px (32 on mobile). Inactive: hairline outline. Active: charcoal fill and a tick (in place of the category dot). Optional category dot and count. `aria-pressed`.                                                                                                                                              |
| **FilterChipLink**    | `lexora/filter-chip`       | The same pill as a link, for single-select views with their own URL (language bank filters). The current one has the charcoal fill, a tick and `aria-current="page"`.                                                                                                                                                                                           |
| **Underline tabs**    | `ui/tabs` `variant="line"` | Page sections (Overview / Examples / Mistakes). Full-width hairline with a 2px foreground bar on the active tab.                                                                                                                                                                                                                                                |
| **Segmented control** | `ui/tabs` (default)        | Two or three views of the same content (Writing / Speaking). Recessed track; the active segment is raised `bg-card` with `shadow-xs` and a 1px `border-input` outline. Inactive segments keep a transparent 1px border, so nothing moves.                                                                                                                       |
| **ThemeChoice**       | `lexora/theme-choice`      | Match device / Light / Dark: a radio group on the segmented track, each with an icon and a label; the chosen one has the segmented outline and a tick in place of its icon; 36px, 44px on phones, where the padding and the icon gap tighten so the three fit a 320px screen. The legend "Theme" is for screen readers. Used in Settings and the public footer. |

### 9.6 Badges ✅

**Rectangles say what something is. Pills say where you are with it.**

| Component               | Shape              | Use                                                                                                                                                        |
| ----------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lexora/category-badge` | Rectangle, `xs`    | The kind of language. `soft` chip or quiet `dot` variant                                                                                                   |
| `lexora/tag-badge`      | Rectangle, neutral | Register (academic / formal / neutral / informal) and skill (writing / speaking)                                                                           |
| `lexora/draft-badge`    | Rectangle, warning | Content still `status: draft`, only in local draft preview (Writing, Speaking, Reading). File icon and the word "Draft"; screen readers hear it is a draft |
| `lexora/status-badge`   | Pill               | New (ink), Learning (warning), Due (charcoal), Known (success); retired, no exercise (muted). The bank shows the stage and says "Due now" in words         |
| `lexora/fit-badge`      | Pill               | The Phase 3 verb-frame fit: Fits (success), Different preposition (warning), Doesn’t fit (neutral)                                                         |
| `lexora/verdict-badge`  | Pill               | Context-fit verdict: Fits · Likely fits · Depends · Unlikely · Not supported. Icon and label, never a score                                                |
| `ui/badge`              | Rectangle          | Generic labels (`default`, `secondary`, `ink`, `outline`, `destructive`)                                                                                   |

All badges are 20px tall with `type-micro` text.

### 9.7 Tile ✅ `lexora/tile`

A tinted, borderless entry point: a white icon square (36px, `rounded-md`), a `type-subheading` title and a one-line `type-caption`. 20px padding, `rounded-lg`.

- **Tones:** a category tint, `neutral` (muted) or `highlight` (at most one per view).
- **Linked tiles** lift with `shadow-sm` on hover.
- Use them for small grids of destinations, not for content lists.

### 9.8 Language result card ✅ `lexora/language-result-card`

The core unit of the Finder. White, flat, 1px `border`, `rounded-lg`. Hover: `border-strong` + `shadow-sm`. Anatomy:

1. `CategoryBadge`
2. **Term** in `type-term` (serif), with the **sense label** in caption beside it when a word has several meanings ("significant · having a real effect")
3. **Reason** (search results): why the search engine returned this result, as a caption with an ink corner arrow ("Stronger than important · Crucial means an outcome depends on it."). The text always comes from the engine, never from the UI.
4. **Meaning**, one line, `type-body` muted
5. **Best when …** (optional): lightbulb in ink plus one line of context. This is the line that makes near-synonyms distinguishable.
6. **Pattern** (optional): mono chip on `bg-muted`, shown when there are no collocations
7. **Collocations** (optional): up to four quiet chips (`border-subtle` on canvas, `type-caption`)
8. **Example** (optional): serif blockquote with a left rule; the target term is marked with the **highlighter**
9. **Note** (optional): caption, for common mistakes or register warnings
10. **Footer**: register and skill tags on the left, `StrengthMeter` on the right

- **Selectable:** with `href`, the term becomes a stretched link, so the whole card opens the detail page. Focus shows a ring on the card.
- **Save:** a ghost icon button (bookmark) with `aria-pressed` (and `aria-busy` while its state loads or a change is on its way). It sits above the stretched link (`z-10`), so it stays separately clickable and focusable. Saved = ink with a filled-check icon. It saves the result's **meaning** — for a collocation card, the meaning it belongs to — and its accessible name says which. It is hidden when no handler is passed.

### 9.9 Table ✅ `ui/table`

- **Header:** `type-overline` in subtle text over a `border-strong` rule.
- **Rows:** 44px, `border-subtle` dividers, hover `bg-accent/60`, selected `bg-ink-soft`.
- **Cells:** language terms in `type-term-sm`; numbers right-aligned, mono and tabular.
- **Layout:** no vertical rules or zebra stripes. Wide tables scroll inside their container; `containerProps` makes it a named keyboard stop.

### 9.10 Card ✅ `ui/card`

The generic container: white, flat, `rounded-lg`, 20px padding, with an optional footer on `bg-muted/50` above a `border-subtle` rule. Prefer a specific pattern when one exists. Don't nest cards.

### 9.11 Page header ✅ `lexora/page-header`

- **Content:** optional eyebrow (string → overline, or a node such as a `Badge`), then the `type-title` in Inter and one `type-reading` line capped at `max-w-prose`.
- **Actions:** right-aligned; they stack below on mobile.

### 9.12 Navigation & app shell ✅ `lexora/nav-item`, `shell/*`

- **NavItem:** 30px row (`control-nav`), `rounded-sm`, 16px icon, `type-label`. Hover uses `bg-accent`. Active uses `bg-accent` + semibold foreground + an **ink icon**, with `aria-current="page"`. An optional count is mono and tabular. In `collapsed` mode it is icon-only, with the label as a right-side tooltip and kept for screen readers; since the semibold label is hidden there, the active item also shows a 2px ink bar on its left edge.
- **Sidebar** (`shell/app-sidebar`):
  - `bg-sidebar`, `border-r`, persistent from `lg` and sticky at full height.
  - Expanded it is `w-sidebar` (248px). It collapses to a 56px icon rail with the header button or ⌘\ / Ctrl+\, animating width over 180ms.
  - From top to bottom: the logo mark and name, a SearchTrigger (an icon button when collapsed), primary nav (Home, Language Finder, Language bank, Practice, Writing Lab, Speaking Lab, Reading Lab, Progress), then Design system and Settings behind a hairline.
  - Below `lg` the same contents open in a left **sheet** from the top bar's menu button. Choosing a destination closes the sheet.
- **Top bar** (`shell/top-bar`):
  - 48px, sticky, `border` bottom, canvas at 95% with a light blur.
  - Left: the menu button (below `lg`), then "Lexora / Page" (the caption is hidden on small screens).
  - Right: a "Prototype" badge only on screens that still show sample data (Home, Practice), set per route in `shell/navigation.ts` with what is sample and what is real, plus a search button below `lg`.
- **Command palette** (`shell/command-palette`): global ⌘K / Ctrl+K. "Go to" lists every destination and navigates for real. "Example searches" open the Finder, "Sample language" opens detail pages, and "Actions" toggles the sidebar. Real language search arrives in Phase 4.
- **Page frame** (`shell/page-container`): `max-w-page`, gutters 16 / 24 / 40px, vertical padding 32 → 48px.
- **Breadcrumb:** sub-routes show their parent, e.g. "Language Finder / significant" on a detail page.
- **Skip link:** the first focusable element on every app page. It jumps to `#main`.
- **User menu** (`shell/user-menu`): at the foot of the sidebar, below a hairline. It shows a 28px round avatar with initials on `bg-muted`, the name (`type-label`), the email (`type-caption`, subtle) and an up/down chevron. It opens upwards: name and email, _Settings_, then _Sign out_ (spinner and "Signing out…" while pending). In the collapsed rail it's the avatar alone with a tooltip, and the menu opens to the right. This is the only always-visible trace of authentication in the app.

### 9.13 Overlays ✅ `ui/tooltip`, `ui/dropdown-menu`, `ui/dialog`

- **Tooltip:** charcoal, 12px, 300ms delay, `shadow-md`. Use it for names and shortcuts, never for essential information.
- **Menu:** white, `border`, `rounded-md`, `shadow-md`. Items are `rounded-sm`, 32px, and highlight with `bg-accent`.
- **Dialog:** `rounded-xl`, `shadow-lg`, `max-w-md`, over `bg-overlay` (charcoal at 20%, black at 60% in the dark theme) with **no blur**. The footer sits on `bg-muted/50`; cancel goes left of confirm.
- **Alert dialog:** confirms something that can't be undone (P9.9c). The same dialog with `role="alertdialog"` and no close button. The title asks ("Delete this attempt?"); the description names what goes and says it can't be undone. _Cancel_ (outline) comes first, so it has the focus when the dialog opens, then the `destructive` action; on phones the action is on top. Clicking outside never closes it; Escape and _Cancel_ do, and the focus goes back to what opened it. While the action is on its way, both buttons are disabled, the action shows a spinner ("Deleting…"), and nothing closes it. A failure shows a danger `Callout` (`role="alert"`) in the dialog and gives the focus back to the action.

### 9.14 Feedback & states ✅ `lexora/callout`, `lexora/empty-state`, `ui/skeleton`

- **Callout:** a tone fill with an icon, title and body. Pass `role="status"` or `role="alert"` when it appears dynamically.
- **Empty state:** a dashed `border-strong` frame, an icon tile, a title, one sentence and usually one action.
- **Skeleton:** `bg-muted` blocks that mirror the final layout, with `role="status"`. No spinners for content.

### 9.15 Learning patterns ✅

Components for language and practice. They are presentational and take data as props.

| Component                 | Spec                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lexora/highlighted-text` | Marks the first occurrence of the target term with the **highlighter** (`bg-highlight`, `rounded-xs`). Use it wherever language is shown in context.                                                                                                                                                                                                                                                                                                                                                                                                              |
| `lexora/gap-sentence`     | A serif sentence (`type-example`) with gap slots. An empty slot is a 2px `border-input` underline with a visually hidden "blank"; a filled slot is the highlighter, or `danger-soft` with a strike-through for a wrong attempt. Usually sits in a `bg-muted` well.                                                                                                                                                                                                                                                                                                |
| `lexora/choice-option`    | A full-width answer row, at least 44px, `rounded-md`, with an optional key-cap shortcut (hidden below `sm`). States: idle (`border-strong`) · selected (ink edge + `ink-soft` + a dot mark and hidden "Your choice"; ticks are kept for verdicts) · correct (success edge and fill + check) · acceptable (ink + check) · incorrect (danger edge and fill + cross) · revealed (dashed success edge + check) · dimmed. The verdict is also given in visually hidden text. `language` renders the label in serif; `pressed` gives toggle semantics for multi-select. |
| `lexora/correction-field` | A sentence to correct in place (Phase 15): a two-row `Textarea` (`resize-none`) prefilled with the authored wrong version, so it wraps at 390px; the form's submit button, then a ghost _Reset_ (`RotateCcw`), on one row below. Reset restores the sentence and returns focus to the field, and is disabled while nothing has changed. Enter submits the form instead of adding a line, and pasted line breaks become spaces.                                                                                                                                    |
| `lexora/order-field`      | Words to put in order (Phase 19). Each word is a toggle (`aria-pressed`) that keeps its place, so focus is never lost; a placed word gets a tick and a dashed outline. Placed words appear in the sentence above, where pressing one takes it out and moves focus to its toggle. The sentence so far is announced (`role="log"`). Number hints are hidden below `sm`.                                                                                                                                                                                             |
| `lexora/fit-badge`        | See §9.6. The Phase 3 fit values; the context tool shows `verdict-badge`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `lexora/strength-meter`   | Three 12×6px segments (`ink` filled, `border-strong` empty) plus "Strength: Moderate / High / Very high". `role="img"` with the label as its accessible name. Strength is relative to the plain word (e.g. _important_).                                                                                                                                                                                                                                                                                                                                          |
| `lexora/progress-track`   | A 4px `bg-muted` track with an `ink` fill. `role="progressbar"` with values and "n of m" text. Never shows percentages or rewards. On tinted panels, pass `trackClassName`.                                                                                                                                                                                                                                                                                                                                                                                       |
| `lexora/language-row`     | Compact list link: `type-term-sm` term, category dot, one usage line (`type-caption`, a context line rather than a definition), optional `StatusBadge` (hidden below `sm`), chevron. Hover `bg-accent/60`. Group rows inside a bordered card with `p-1`.                                                                                                                                                                                                                                                                                                          |
| `lexora/mistake-row`      | A correction, not a failure: overline type label; the old form in serif, struck through in muted text; an arrow; the better form in full colour; one line of why; an optional outline `sm` action. The struck text is announced as "Instead of …, use …".                                                                                                                                                                                                                                                                                                         |
| `lexora/skill-comparison` | The same idea in writing and in speaking. Two bordered panels side by side from `sm`, each with a skill tag and a serif example with the highlighter. Below `sm` it becomes a segmented switch, so the pair stays comparable without a long stack. An optional note follows in caption.                                                                                                                                                                                                                                                                           |

### 9.16 Task 1 visual ✅ `lexora/task-one-visual`

An IELTS Academic Writing Task 1 figure, drawn from a prompt's data: a line graph, bar chart, pie chart, table, process diagram or pair of maps. It is a server component: no client JavaScript, hover values, tooltips or animation.

- **Frame:** a `<figure>` with the visual's title as its caption (`type-subheading`), then the drawing. Line graphs, bar charts, pie charts and maps end with _Show the data as a table_.
- **Text alternative:** the authored summary is for screen readers only, because it gives away part of the answer. The exact figures of a chart are in a native `<details>`, closed at first and open to everyone, as a table with row and column headers. A table and a process are already text, so they have no second one.

**Line graphs and bar charts**

- **Drawing:** an SVG without a `viewBox`, placed in percentages, so strokes and markers keep their size at every width. All text around it is HTML: ticks and category names in `type-micro`, axis titles and the key in `type-caption`. The value axis is titled "Average wait (days)"; the unit is left out when the label already says it ("Number of students").
- **Axes:** gridlines in `border`, the zero line in `input`. Authored bounds are used exactly; a missing bound includes 0 and extends to the next tick. Bars always start at zero.
- **Key:** above the plot, wrapping, for one series too. Each swatch repeats the series' marker and stroke, or its fill.
- **Orientation:** vertical charts are 256px tall (288 from `sm`). Horizontal bars put the category names in a column on the left, and the chart grows with the number of bars; every category has room for a name on two lines.
- **Narrow screens:** nothing is scaled down. A chart with too many categories for a phone scrolls inside its own plot, beside a value axis that stays put, and the plot can be focused and scrolled with the keyboard. A line above it says so ("Scroll sideways to see the whole chart."), because a phone hides the scrollbar and the cut can fall neatly between two categories.
- **Screen readers:** the SVG is an image named "Line graph: …" or "Bar chart: …"; its key, ticks and labels are hidden, because the data table carries them.

**Pie charts**

- **Pies:** one to four, sharing one key above them, each up to 304px wide with its name (`type-label`) on top. They stack on a phone and sit two across in a reading column. Slices run clockwise from 12 o'clock, in the key's order, with a thin `card` gap between them.
- **Labels:** each slice has its letter and exact share beside it ("E 5%") in `type-micro`, because a pie has no axis to read. Labels move apart when they would touch, and one that leaves its slice gets a hairline to it. A share of 0% has no slice, so a line under the pie names it.
- **SVG:** it has a `viewBox` and scales with the pie. That is safe here because all its text is HTML, placed over it in percentages.
- **Screen readers:** the key and all the pies are one image, "Pie charts: …".

**Tables**

- The visual is the table itself: its unit as a caption (`type-caption`), headings as written (not in capitals), row names in `type-label`. A column with any figures lines up on the right, a column of words on the left. Rows have no hover, because nothing in them can be clicked.
- A table too wide for a 390px screen scrolls on its own, keeps the row names in view, can be focused and scrolled with the keyboard, and has the line "Scroll sideways to see every column." above it below `sm`. Data tables behave the same. At 320px a table that just fits 390px may scroll by a few pixels, without the line or a keyboard stop of its own.

**Process diagrams**

- One column of numbered boxes at every width (`bg-muted`, `border-strong`, `rounded-md`): the stage's name in `type-label`, then its description in `type-body`, with an arrow down between boxes. It is an ordered list, so screen readers get each stage and its number.
- A process that repeats has a line up the right side, from the last box to the first, and its last box says so: "Then back to stage 1: …".
- There are no branches. The content format has none, so a side path is described in its stage.

**Maps** (Phase 20)

- Two maps of one place, one above the other at every width, each with its date or name (`type-label`) and a small "↑ N": north is always at the top.
- **Features** are rectangles on a 16 by 12 grid (4:3), each with its name inside it in `type-micro`, so colour is never the only signal and there is no key. A building is `card`; green space, water and roads use the map tokens (§3.8); open ground is the canvas with a dashed edge. Edges are `input` (3:1 against the canvas and card, less against the tints; the name carries the meaning). Roads are drawn over water, without an edge across a junction.
- The content check refuses a label that wouldn't fit at 320px, so nothing is scaled down, cut off or scrolled.
- **Screen readers:** the maps are one image, "Maps: …". _Show the data as a table_ says where each feature is on each map, in words worked out from the grid: "north-west", "south, from west to east", "north-east (smaller)", "not there".

### 9.17 Writing and transcript check

`CheckPanel` and `AnalysisResults` (`src/components/analysis/`, P10.5a, P10.5b, Phases 21 and 22), used by the Writing Lab (`AnalysisPanel`) and the Speaking Lab (`TranscriptCheck`): common mistakes, linking words and repeated vocabulary in the learner's answer, with suggestions from Lexora's published language. In the Writing Lab it is the first of the attempt page's sections (§10.3d), for an attempt in progress and for a finished one. It never changes the learner's text.

- **Asking:** headed "Check your writing", one `type-caption` line on what it does and doesn't do (only mistakes Lexora knows, no score, no change), then _Check my writing_ (`Button` outline). It runs only when pressed, never while typing, on the text on the page, saved or not. The button becomes "Checking…" and then _Check again_, and keeps the focus. A `role="status"` line beside it says what was found: "Checked: 2 common mistakes, 9 linking words and 4 repeated words or phrases."
- **Common mistakes (Phase 21):** first, in the order they appear, each open. The summary is the learner's own words and "found once". After the places, a wrong preposition has a line on how the word is used, "Preposition: depend on + noun" (Phase 27; `type-body`, the pattern in `type-label`), when Lexora publishes it. Then comes "A similar mistake, corrected" (`MistakeRow`: the authored wrong and right sentences and the reason) and a link to the word's page. One line above says that Lexora checks only for mistakes it knows, and to dismiss one that is right in the sentence. None found: "Lexora found none of the common mistakes it knows. Your answer may still have others."
- **Linking words:** grouped under what they do, in the Finder's names ("Contrast", "Adding a point"; `type-caption` headings), in the order they first appear; those without a function are "Other linking words", last.
- **Repeated words and phrases:** most used first, under one line: "Repeating the words of your topic is often right: a different word can change the meaning."
- **A finding:** a native `<details>` card (`bg-card`, `border-border`, `rounded-lg`). Its summary is the word and "used 3 times" in `type-caption`. Open, it lists each place as a short excerpt with the word marked (`HighlightedText`), then "You could also use" with up to three suggestions: the term as a link that opens a new tab, how it relates ("More formal than “however”", "Does the same job as “furthermore”") and the authored note. A linker used three times or more is open at first and says in words that another may read better in places. For linkers and repetition, counts are stated and never called mistakes. Nothing in the panel is red or amber.
- **Show in draft (P10.5b):** each place has _Show in draft_ (`Button` ghost `xs`; _Show in answer_ on a finished attempt), named for screen readers with the word and which use it is. It selects those words in the answer and moves the focus there, and changes nothing, so nothing is saved.
- **After an edit:** the found line is replaced by "Your answer has changed since this check. Check again to see where things are now.", and the _Show in draft_ buttons go, because the places would point at other words. The findings stay readable. It isn't announced, because it comes while the learner types.
- **Dismiss:** _Dismiss_ (`Button` outline `xs`) at the end of an open finding hides it until the learner leaves the page or finishes the attempt, also in later checks; the list's heading takes the focus. "2 dismissed for this visit" with _Show dismissed_ (outline `sm`) comes after the lists. A list with nothing left says "You’ve dismissed everything found here."
- **States:** nothing written ("There’s nothing to check yet. Write something first."); none found, said for each list; no alternative ("Lexora has no alternative for this one yet."); and a danger `Callout` "Not checked" for a session that ended (with _Sign in_ in a new tab), too many checks, or a failure. A failure keeps the earlier findings.
- **On a transcript (Phase 22):** the same, under _Transcript_'s form on a question's page and on a saved attempt's (§10.3i, §10.3j). It is headed "Check your transcript" in `type-heading`, like the sections around it, with _Check my transcript_ and _Show in transcript_. Its line adds that it finds more with full stops and commas, that the browser may have misheard, and that checking sends the transcript to Lexora, which doesn't store it. While the browser transcribes, the button only says "Stop the transcription first, then check."; while a save is pending, _Show in transcript_ goes. Nothing there: "There’s nothing to check yet. Transcribe or type what you said first."

### 9.18 Planned

- **Toasts** 🔜: bottom-right on desktop, at most one at a time, 4s, with Undo when the action can be reversed. Until then, saving confirms with the calm bottom notice (§10.7): "Saved “…” to your language bank.", "Removed …", or, when the server refuses, "Couldn’t update “…”. Please try again." with the button restored.

---

## 10. Screen patterns

The core screens. They reuse the shell, `PageContainer`, `PageHeader` and the components above. Any prototype screen must say what is sample data and what isn't stored; none remains.

### 10.1 Home (`/home`)

The learner's starting point (Phase 5 Step 7; Phase 7.4): only what is true for this learner, each line changing what they do next. Home describes the session Practice will open and the bank as the bank counts it; it works nothing out on its own (ARCHITECTURE §9, decision #94).

- **Layout:** one column at `max-w-reading` under the full-width header, at every width. There's no side column.
- **Header:** "Welcome back, {first name}" and one line: "3 meanings are ready to review." or "Nothing is due right now. Your next review is in 2 days." Actions: _Find language_ (outline) and, when Practice has a session, _Start review_ (primary).
- **Verification reminder:** only while the email is unverified, an info `Callout` under the header: "Verify your email when it suits you", the address the link went to, "Everything in Lexora works in the meantime", and a link to Settings for a new one. It never blocks anything and disappears once the address is verified.
- **Ready to review:** the single **highlighter panel**.
  - With a session: "n meanings ready now", "A session takes up to five, one exercise each.", then **Your next session** (`type-label`) over a muted `type-caption` list of the session's reasons in Practice's words and order: "1 meaning: Missed the last 2 times.", "2 meanings: Not practised yet." Then _Start review_.
  - "Ready" counts the due meanings Practice can offer (an exercise exists); "n or more" when the backlog is larger than Practice's pool.
  - Otherwise: "Nothing is due right now" with the next review and _Open language bank_. There's never an action to review something before it's due.
- **Continue where you left off (P12.7, P33.2):** one bordered row (`AttemptRow`) that opens the learner's latest unfinished attempt of the last 14 days: "Writing · Edited 2 days ago", "Speaking · Saved 2 days ago, not rated yet", or "Reading · 4 of 13 answered · Edited 2 days ago". Never more than one, never a button, and nothing when there is none. It also shows under the empty bank's panel.
- **Your language bank:** one text line, no tiles and no zeros: "12 saved · 8 learning · 2 known · 5 due". Each count is a `text-ink` link to that bank filter (`/bank`, `?show=learning`, `known`, `due`), underlined on hover, with a visually hidden suffix (": show in your language bank"; ": open your language bank" for _saved_) so each link is named on its own, and the global `:focus-visible` ring. The numbers are the bank's chip counts, so a due meaning also counts under its stage. _Open language bank_ sits at the heading's right.
- **Recurring mistakes:** up to three `MistakeRow`s, the most recent first: the wrong → right versions, the authored explanation, "You've made this mistake 2 times in the last 30 days", and _Open “term”_. Hidden when there are none.
- **Recently saved:** up to four `LanguageRow`s (term, kind, best-when line, status), newest first. Hidden for an empty bank.
- **No Quick actions:** Phase 7.4 removed the side list. _Find language_ is in the header, and the bank line and its heading link open the bank.
- **Empty bank:** "Welcome to Lexora", "Save language from the Finder to start reviewing it.", _Find language_, and one highlighter panel saying what the bank does. No counts.
- **Unavailable:** a danger `Callout` with _Try again_; never stand-in data.
- **Not here:** weekly focus, weak areas, minutes, "reviewed today", percentages, progress bars, charts or streaks.

### 10.2 Language Finder (`/finder`) and Explore (`/explore`)

One view, two homes: `/finder` inside the app shell and `/explore` in the public frame. Only the eyebrow, title and where searches go differ. The server runs the query through the language engine (`LanguageSearchService`) and passes the response in; the view never searches, ranks or corrects anything itself.

- **Search:** header, then the hero `SearchField` inside a `form role="search"`. The query lives in the URL (`?q=`), so a search can be shared, refreshed and revisited with back/forward. `/` focuses the field; Escape clears it (a second Escape leaves it). On mobile a _Find_ button sits inside the field.
- **Search as:** single-select `FilterChip`s for Word · Phrase · Preposition · Collocation · Linker · Expression · Context. They change the placeholder and the example searches only; the engine reads the query's shape itself, and the chip for the shape it recognised is selected. Below `sm` they form one horizontally scrollable row.
- **Example searches:** quiet `bg-muted` pills. Every example is covered by the golden search suite.
- **Coverage caption:** always visible — Lexora covers a growing, curated set of IELTS language, and every result says why it appears.
- **Show only (Phase 4 filters):** below the caption, a hairline, then four labelled `NativeSelect`s — Kind · Function · IELTS use · Topic — each with **Any** first. Choosing a value navigates straight away (focus stays on the select); _Any_ removes that filter. There is no removable chip row: the "Search as" chips stay the only pill row.
  - **Counts:** while browsing and on the start page, each option shows how many meanings it would match given the other filters ("Linker (11)"). Options that would match nothing stay listed, show (0) and are disabled; the selected option is never disabled. With a query the options show no counts (the engine counts only the query's own results, in the caption).
  - **Caption:** one line under the row when any filter is on: "Showing only _Linker_, _Writing Task 2_ · 3 of 6 results · _Clear filters_". Each value is an underlined link that removes it (named "Remove the kind filter: Linker"); _Clear filters_ removes them all and keeps the query.
  - **Layout:** a container grid — one column, two from `@sm`, four from `@3xl` (one row of four on Explore at `lg`). Below `sm` the row sits behind a full-width outline **Filters** button (`aria-expanded`, "2 on" when filters are active) that opens it in place; Escape closes it and returns focus to the button. No sheet, no overlay.
  - **No JavaScript:** the row is a GET form with an _Apply filters_ button inside `<noscript>`; the page redirects to the canonical URL.
- **Browse (filters without a query):** the matching meanings as `LanguageRow`s (term, kind dot, the sense label and best-when line) in one bordered card, `max-w-reading`, under "41 meanings" and "Core IELTS language first, then A–Z · 1–30 of 41". 30 per page; _Previous_ · "Page 1 of 2" · _Next_ below (a dimmed placeholder at either end, so the controls don't move; 44px tall on touch). Changing page moves focus to the list heading.
- **Before searching:** the context tool on a real example sentence, and the same idea in writing and speaking (_furthermore_ / _on top of that_), both built from engine responses.
- **Results:**
  - "Understood as" with the engine's interpretation ("Stronger alternatives to “important”"), the mode and the result count
  - a notice when the term was read differently from how it was typed: a corrected spelling ("Showing results for “responsible for” — you typed …"), a spelling variant, or a full-text fallback
  - a **fit guide** ("Which one fits?", "How they differ": term → when) in a sticky right column at `xl`, above the cards below `xl`
  - result cards in the engine's groups (headings such as _Stronger_, _Between sentences_), each with its **reason**
  - _Common mistakes_ (`MistakeRow`s) when the query concerns one ("responsible of")
  - _More searches_ pills
- **Context gap** (Phase 4 Step 4.6): a query with one or two gaps shows the context tool for the learner's own sentence, rendering the engine's answer as it is — groups, order, verdicts, reasons, pairs and mistakes; nothing is recomputed or combined in the view.
  - **Sentence:** the learner's words in a `bg-muted` well (`GapSentence`), blanks where the engine's gap reader found them, numbered _1_ and _2_ when there are two. Choosing an answer puts it in the sentence (a pair fills both gaps; a Phase 3 verb also fills the preposition it brings), with a caption inviting another choice.
  - **Title:** "Which verb fits this sentence?" for the Phase 3 verb-frame answer; otherwise "What fits this gap?" / "What fits these gaps?".
  - **Groups:** the engine's groups in its order, each an `h3` and one bordered list. In a two-gap sentence each heading names its scope (_Both gaps_, _Gap 1_, _Gap 2_). The _Both gaps_ group comes first with the caption "Each answer fills both gaps together, as one pattern", and the first single-gap group is introduced with "The answers below are for one gap each. Lexora doesn’t combine them."
  - **Answer rows:** the word(s) in `type-term-sm` as a toggle button (`aria-pressed`, named "Try “…” in the sentence"); a pair reads _invest … in_; the chosen one shows `ink-soft` and a dot mark (not a tick, which the _Fits_ badge uses); a `VerdictBadge` (§9.6); the engine's reason in caption; "How to use “…”" to the language page. Rows stack and wrap at every width.
  - _Mistakes to avoid_ (`MistakeRow`s) when the answer carries authored mistakes, then a native `details` disclosure, "What the fit labels mean", listing the five verdicts. Verdicts describe the sentence's pattern, never a grammar check.
  - **No pattern found:** a dashed empty state — "Lexora couldn’t find a pattern it knows for this gap yet", the sentence with its blanks, a tip to add words around the blank, and example searches. Never "no correct answer".
  - **More than two gaps:** the engine answers with an ordinary search; an info callout above it says "Lexora reads up to two gaps at a time".
- **States:**
  - **Loading:** while a new search loads, the results area becomes a skeleton of the results layout (`aria-busy`, "Searching…" for screen readers). No spinner, no motion.
  - **Did you mean:** when two words are equally close, the engine doesn't guess; the view offers both as buttons.
  - **No match:** a dashed empty state that says nothing matches yet, suggests a single word or an "I want to …" query, and offers the example searches.
  - **Filtered out:** when a search found results but the filters hide them all, the dashed empty state says so with the engine's own count — "Your search found 5 results, but none match these filters" — and links to _Show all 5 results_. Never "no results".
  - **Nothing to browse:** "No language matches these filters yet", with _Clear filters_. With a topic it explains that general language isn't tagged with one.
  - **Error:** a danger callout ("Search isn’t available right now") with _Try again_.
  - A visually hidden status line announces the result summary after each search.
- **Saving:** the card's bookmark. Visitors get the save gate (§10.7).

### 10.2a Language bank (`/bank`)

The learner's saved meanings and when each comes back (Phase 5 Step 4).

- **Header:** `PageHeader`: "Language bank", "Everything you've saved, and when it comes back."
- **Filters (Phase 7.2):** one row of `FilterChipLink`s with counts, in a `nav` named "Filter by learning state": _All_, _New_, _Learning_, _Known_, then _Due_. The stages exclude retired senses. _Due_ overlaps them and includes new saves, as the review queue does, so its count is the _Start review_ number.
  - Each is a link (`/bank`, `/bank?show=due`, …; `?show=` before `?page=`, one URL per view), and pages count the filtered rows.
  - They replace the Phase 5 summary line, whose partition ("3 due now · 5 learning") would disagree with stage counts that include due senses.
  - Beside them, a primary _Start review_ with "n due" (due plus new) links to Practice, only when something is.
  - A filter with nothing in it says so in one line, with _Show all_: "Nothing is due right now.", "No new meanings right now.", "No meanings in Learning right now.", "No known meanings yet."
- **Sections:** in order, each an `h2` and one bordered list (`rounded-lg border bg-card p-1`, rows divided by `border-subtle`):
  - _Ready to review_: Due, then New;
  - _Coming up_: Learning, Known, and senses with no exercise yet, by when they come back;
  - _No longer reviewed_: retired senses, with "Replaced by …" when they have a replacement.
- **Row:**
  - the term (`type-term-sm`, the link to its language page), the kind dot and the sense label;
  - the definition (`type-body`, muted), the first authored pattern (`type-mono` chip), and the first authored example (`type-example`, highlighted);
  - the row's learning state (Phase 7.1, read for the page in one batch):
    - a `StatusBadge` with its stage (New, Learning or Known; or No longer reviewed / No exercise yet), even when it's due;
    - the next review in caption, "Due now" in `text-foreground` medium so due is said in words, not colour: "Due now", "Next review in 3 days" (whole days, no timezones);
    - the reason when it adds something: "Missed the last 2 times.", "Answered correctly the last 4 times.", "Saved again, so its reviews start over." ("Not practised yet" isn't repeated beside New);
    - "Missed n times" once a card has two wrong answers, unless the reason already says the same number;
  - each recurring mistake (§16 of the Phase 5 spec) as a `MistakeRow` in a `bg-muted` well: "Your mistake", the wrong → right versions, the authored explanation and "You've made this mistake 2 times in the last 30 days" (or "You answered “at” 2 times…");
  - a ghost icon button that removes it, named "Remove “term (label)” from your language bank", 44px on touch.
- **Removing:** it goes through the shared save flow (the same endpoint and notices as the Finder). The list refreshes only once the server confirms. On failure, including the rate limit, the row stays and the notice says why.
- **States:**
  - **Empty:** `EmptyState`: "Your language bank is empty", with _Find language_.
  - **Loading:** a skeleton of the list inside the page.
  - **Error:** a danger `Callout` with _Try again_.
- **Pagination:** 50 per page with _Previous_ · "Page n of m" · _Next_, as in browse.
- **Not here:** filters, sorting controls, search or notes.

### 10.3 Practice (`/practice`)

The learner's review session (Phase 5 Step 5): up to five due meanings, one exercise each, checked and recorded by the server.

- **Session:**
  - one exercise at a time at `max-w-reading`, no intro screen;
  - "Review n of 5 · mode" with a `ProgressTrack` above, _End session_ on the right;
  - the mode as the card heading (`h1`): _Complete the sentence_, _Type the preposition_, _Which is correct?_, and from Phase 15 _Correct the sentence_, _Choose the word_, _Choose the preposition_, _Which is more formal?_, and from Phase 19 _Put the words in order_. The headings, keyboard hints and refusal wording live in `src/learning/exercise-text.ts`;
  - under it, why practice selection chose the item (Phase 7.3), in one muted `type-caption`: "Missed the last 2 times.", "Due for review.", "Not practised yet." Observed facts only: never "recommended", never a judgement.
  - when the exercise re-asks a recurring mistake (Phase 7.5), the same caption reads "A mistake you’ve made more than once." It is shown before the answer, so it never quotes the mistake, its correction or a hint. There is no badge, colour or extra marker, on Practice or Home.
- **Complete the sentence / Type the preposition:** the cue (the definition, with the meaning label when the item has several; or the pattern with its preposition hidden, as `type-mono`), the sentence in a `bg-muted` well as a `GapSentence`, and one input with _Check_. The input's label carries the sentence ("Missing word in: There was a … increase…"), and "2 words" is shown under it when the blank holds more than one. The headword isn't shown before answering: it would be the answer.
- **Which is correct?:** the term (serif) and meaning label, then the two authored versions as `ChoiceOption`s in the language voice.
- **Choose the word / Choose the preposition** (Phase 15): the same cue and sentence well as the typed versions, then 2–4 `ChoiceOption`s in the language voice, shown in lower case. There is no word count: it could point to the answer. Once answered, the blank shows the right word, or the chosen one struck in `danger-soft`.
- **Correct the sentence** (Phase 15): the kind of mistake as the cue ("A preposition mistake"), then a `CorrectionField` with the authored wrong version, _Check_ and _Reset_. A wrong answer's feedback shows the sentence struck → the correction, then the explanation.
- **Which is more formal?** (Phase 15): the question ("In formal writing, which is more formal?") and the two headwords as `ChoiceOption`s. A wrong answer's feedback names the more formal one and gives the relation's note when it has one.
- **Put the words in order** (Phase 19): the meaning as the cue, then an `OrderField`: the sentence in a `bg-muted` well with the words placed so far, the shuffled words as toggles, _Check_ (enabled once every word is placed) and _Reset_. Keys 1–8 place or take out a word, Backspace takes out the last one, and Enter checks unless a button has focus. A wrong answer's feedback shows the learner's order struck → Lexora's order, and says the order was checked only against the sentence Lexora has.
- **Feedback** comes only from the server's answer, in a `Callout` (`role="status"`): _Correct_ (success) or _Not quite_ (danger), each with an icon and text. It says what Lexora was looking for, the authored explanation (the matched mistake's, the pattern's note, or the sense's best-when), "Also accepted here: …" when the content accepts other answers, the next review ("Next review in 3 days"), and _How to use “term”_ to its language page. Answered options lock, and focus moves to _Continue_.
- **Recurring mistake:** when a wrong answer makes the same mistake twice in 30 days, the feedback adds one emphasised line: "You've made this mistake 2 times in the last 30 days" (or "You answered “at” 2 times…"). Nothing else changes: no penalty, no extra review.
- **Refusals:** an item already reviewed, no longer due, changed or retired shows an info `Callout` and is skipped, uncounted. A failed request, the rate limit ("You're going a little fast. Try again in a moment.") or an ended session keeps the answer and nothing advances.
- **Focus and keyboard:** a typed exercise focuses its input (its label reads the sentence), a correction its field; a choice focuses the heading. Enter checks, then continues; 1–2 (up to 1–4, as many as there are options) choose. Putting words in order focuses the heading too: 1–8 place or take out a word and Backspace takes out the last. There are no time limits.
- **Summary:** "You reviewed n · m correct", built from the server's answers: each item with its verdict and next review, linked to its language page. _Review 5 more_ when more is due, and _Open language bank_.
- **Drills** (Phase 15): "All due · Prepositions · Collocations" as `FilterChipLink`s in a `nav` labelled "What to practise", above the session and under the header otherwise; the current one is marked with `aria-current`. A drill is `/practice?focus=prepositions` or `?focus=collocations`; _Review 5 more_, _Try again_ and the signed-out link keep it.
- **States:** nothing saved → `EmptyState` "Nothing to review yet" with _Find language_; nothing due → "Nothing is due right now", with the next review when there is one, _Open language bank_ and _Find language_; nothing of a drill due → "No preposition practice is due right now" (or collocation), with "The next one is in 3 days." when there is one; unavailable → a danger `Callout` with _Try again_.
- **No XP, streaks, hearts, points or confetti.**

### 10.3a Writing Lab (`/writing`)

The start page of the Writing Lab (P9.1): the two Academic tasks, then the learner's latest attempts. It links only to pages that exist.

- **Layout:** the standard `PageHeader`, then one `max-w-reading` column with two labelled sections (`h2` in `type-heading`).
- **Academic tasks:** two neutral `Tile`s side by side from `sm`, each with what to write, the word minimum and the suggested time. Each tile is a link to its task's prompt library (§10.3b).
- **Recent attempts:** the five most recently changed, newest first, in a bordered list. _View all_ (`type-label` in `text-ink`, underlined on hover; "View all attempts" for screen readers) sits at the right of the section's heading, as on Home, and opens the history (§10.3e). It is there only when the list has attempts. Each row has the learner's title (`type-label`), or the prompt's title when there is none; the prompt's title under a custom one; and "Task 2 · 180 words · Edited 3 days ago" in muted `type-caption`. Times are whole elapsed days, as in the bank. A list never shows the draft's text. The whole row is one link to the attempt's page (§10.3d), with the title as its name and the last line as its description, because attempts on one prompt can share a title. Hover tints the row (`bg-accent/60`); focus draws an inset ring inside the list's border.
- **Attempt status:** a pill with a dot and text at every width: _In progress_ (`bg-ink-soft text-ink-strong`) or _Completed_ (`bg-success-soft text-success`). Never "Draft", which marks unpublished content (`DraftBadge`), and never a `StatusBadge`, which is for learning status.
- **States:** no attempts → `EmptyState` "No attempts yet" with _Task 1 prompts_ and _Task 2 prompts_; unavailable → a danger `Callout` with _Try again_, and the tasks stay visible.
- **Loading (P9.10b):** the header, the tasks and the _Recent attempts_ heading come at once. Under the heading, three skeleton rows (the title, one caption line and the pill) in the list's frame, with `role="status"` and "Loading your recent attempts…" for screen readers. No spinner. _View all_ waits for the rows.

### 10.3b Writing prompt libraries (`/writing/task-1`, `/writing/task-2`)

One screen for both tasks (P9.2a): the task's prompts, filtered by topic and, on Task 2, by essay type (P18.3).

- **Layout:** the standard `PageHeader` ("Writing Task 1", then what to write, the word minimum and the time), then one `max-w-reading` column. The top bar shows _Writing Lab / Task 1_.
- **Filters:** one wrapping row of `FilterChipLink`s with counts, in a `nav` named "Filter by topic": _All_, then each topic that has a prompt, in the app's topic order. Task 2 has a second row above it, "Filter by essay type": _All types_, then _Opinion_, _Discussion_, _Benefits and drawbacks_, _Problems and solutions_ and _Two-part question_, each when it has a prompt. The two combine: a chip keeps the other row's choice, and its count is what its link shows. The type row is left out while no prompt has a type. Each view has its own URL (`?type=opinion&topic=health`).
- **Prompt cards:** `Card`s in one column, two from `sm`, easiest first. Each has the title (`h2` in `type-subheading`); "Line graph · Health · Advanced" and "At least 150 words · about 20 minutes" in muted `type-caption`; and a `DraftBadge` on drafts, which only local draft preview shows. Task 2 names its essay type instead: "Opinion · Health · Advanced". A list never shows the question. The whole card is one link to the prompt's page (§10.3c), with the title as its name; hover and focus look like a Finder result's.
- **States:** no prompts → `EmptyState` "No Task 1 prompts yet" with _Browse language for Task 1_; no prompts for the filters → one line that names them ("No Task 2 “Opinion” prompts about “Health” yet.") with _Show all_, and the filters stay; unavailable → a danger `Callout` with _Try again_, which keeps the filters.

### 10.3c Writing prompt page (`/writing/prompts/[id]`)

One prompt, as the learner works from it (P9.3b).

- **Layout:** a back link to its library ("Task 1 prompts", as _Back to search_ in §10.4), the standard `PageHeader`, then one `max-w-reading` column. The top bar shows _Writing Lab / Prompt_; the page has the full title.
- **Header:** "Writing Task 1" as the eyebrow, with a `DraftBadge` beside it on a draft (local draft preview only); the prompt's title; then "Line graph · Health · Advanced", or "Opinion · Health · Advanced" for Task 2.
- **Question card:** _Question_ (`type-reading`) and _How to answer_ (`type-body`), each under an `h2` in `type-subheading`, then "At least 150 words · about 20 minutes" in `type-label`.
- **Visual card:** Task 1 only, the visual (§9.16) in a default `Card` with no padding added, because its tables are sized for one on a phone.
- **Attempt controls:** below the question and the visual, with one primary button (`lg`).
  - _No unfinished attempt:_ _Start an attempt_.
  - _An unfinished attempt:_ a muted `type-caption` line about it, "In progress · 120 words · Edited 3 days ago", which also describes the link for screen readers. Then _Continue your attempt_, primary, which opens it, and _Start another attempt_ (outline) beside it, or below it on phones. With several unfinished, only the one changed last is offered. The Writing Lab lists the learner’s five latest attempts on any prompt; the history (§10.3e) lists them all.
  - _Couldn’t check:_ a muted line that says so and links to the Writing Lab, then _Start an attempt_. No danger `Callout`, because the page still works.
- **Starting an attempt:** while the button works it is disabled, with a spinner and "Starting…", and a status message for screen readers; it stays that way until the attempt's page opens. A second press does nothing. _Continue your attempt_ stays usable meanwhile. A failure shows a danger `Callout` (`role="alert"`) under the buttons, and the one pressed gets keyboard focus back: the prompt isn't available any more, too many requests, the session ended (with _Sign in_, which returns here), or "Couldn’t start your attempt. Try again."
- **States:** unavailable → a danger `Callout` with _Try again_ and a link back to the Writing Lab. A prompt that doesn't exist, or that the learner may not see, is a 404, shown inside the shell (§10.3f).

### 10.3d Writing attempt page (`/writing/attempts/[id]`)

One of the learner's own attempts (P9.4), and where they write their answer (P9.5).

- **Layout:** a back link to the Writing Lab and the header, then the prompt and the answer. From `xl` they are two equal columns, with the prompt on the left: the page scrolls the prompt, and the editor stays in view (`h-pane`, sticky). Below `xl` they are one `max-w-reading` column, with the answer under the prompt. The Phase 10 sections (the writing check, the self-assessment, the model answers) come after the answer in the page: below `xl` they follow it, and from `xl` they sit under the prompt in the left column while the answer spans both rows on the right and stays in view. There are no tabs: they would hide the question while the learner writes. The top bar shows _Writing Lab / Attempt_. While the attempt is in progress it doesn't link to the prompt's page, which is a 404 once the prompt is retired.
- **Header:** "Writing Task 1" as the eyebrow, with the attempt's status pill (§10.3a) and, in local draft preview, a `DraftBadge`; the learner's title, or the prompt's when there is none; then the prompt's facts, after its title when the attempt has its own.
- **Question and visual:** the same two cards as on the prompt's page.
- **Your answer:** one labelled `Textarea`, 384px high below `xl`, so the question stays close however long the answer gets; its text scrolls inside. It never takes focus by itself. It can't be typed in until the page is ready. At 20,000 characters a line under it says that nothing more is added.
- **Word count:** beside "Your answer", on its own line below `sm`, so the field stays still as the text changes (at 320px the longest text takes a second line). `type-label` with tabular numbers, in three states: "0 words · Minimum 250"; "180 words · 70 below the minimum of 250", with a warning icon and `text-warning`; and "253 words · Minimum of 250 reached", with a check and no colour. Reaching the minimum gets no praise, because length says nothing about quality. Screen readers find it as ordinary text above the field and hear only that the minimum was reached or lost, once typing has paused for a second. A completed or archived attempt shows it too, when it has text.
- **Timer (P9.8a):** one row at the top of the answer, above "Your answer", so it stays in the sticky pane from `xl`. It is as tall as its length list (40px) in every phase and stays on one line from 320px, so the field never moves.
  - _Ready:_ "Timer" and a `NativeSelect` of lengths, 5 to 90 minutes in steps of 5 plus the prompt's own length if it falls between them. The prompt's suggested time is chosen at first, and the question's _How to answer_ line already says it ("about 40 minutes"). Then _Start_ (`Button` outline `sm`, play icon).
  - _Running:_ the time left in `type-subheading` with tabular numbers ("39:59"), then _Pause_ (the same outline button as _Start_) and _Reset_ (`Button` ghost `sm`, the quieter action). _Paused:_ the time, "Paused" in words, _Resume_ and _Reset_.
  - _Time's up:_ an alarm-clock icon and "Time’s up" in `text-warning`, with _Start again_ (the same length) and _Reset_. "0:00" isn't shown: the words say it, and the buttons need the room at 320px. Nothing is submitted: the answer stays and goes on saving.
  - _Keyboard:_ start, pause, resume and start again are one button whose label changes, so the focus stays on it; _Reset_ hands the focus to _Start_.
  - _Screen readers_ hear "4 minutes 30 seconds left" instead of the digits, but the time isn't a live region. They hear each change once ("Timer started: 40 minutes", "Timer paused: 12 minutes 30 seconds left", "Time’s up. Your answer stays here and keeps saving."), and nothing on load.
  - It counts from the clock, not from ticks, so a hidden tab, another Lexora page or a sleeping computer doesn't stop it. A reload or signing out ends it, and starts it again at the suggested time. It is separate from the writing time saved with the answer (P9.8b measures it, P9.8c saves it).
- **Saving (P9.6c):** the text saves itself, and one line under the field says where it stands (`type-label`, as tall as its button from the start). It is never above the field, where a message would push the text down mid-sentence.
  - _Muted:_ "Saves as you write" before the first save, "Unsaved changes", "Saving…" without a spinner, and "Saved" with a check.
  - _Trying again by itself_ (`text-warning`, warning icon): "Save failed. Trying again…" and "You’re offline. Not saved yet.", each with _Try now_ (`Button` outline `xs`); and "Save failed. Trying again in a moment." after too many saves, with no button.
  - _Stopped_ (`text-danger`, "Save failed"): a danger `Callout` (`role="alert"`) under the line gives the reason and what to do. The reasons: the session ended, a newer version was saved somewhere else, the attempt is finished, it can't be found, or the server refused the text. The text always stays in the field. From `xl` the field gets shorter to make room.
  - _Links_ in the callout open a new tab, because this one holds unsaved text: an `ExternalLink` icon after the label, and "(opens in a new tab)" for screen readers. When one of these controls, or _Try now_, goes while it has the keyboard focus, the field takes the focus.
  - _Screen readers_ hear that saving fails and that it works again, once each, and never an ordinary save.
  - _Leaving:_ the browser asks before a reload or a closed tab only while something is unsaved. Links inside Lexora need no question, because the text is kept.
- **Spelling help:** a toggle under the field, _Spell check and autocorrect_, with _On_ or _Off_ in words (`Button` outline `sm`, `aria-pressed`; on adds the ink edge and `ink-soft`). It is off at first, as in the exam, and the browser remembers the learner's choice, in every tab. A line under it says that these are the browser's own tools, that the exam has neither, and that some phone keyboards correct words anyway.
- **Finishing (P10.9c):** _Finish attempt_ (`Button` `sm`, primary) is the last control in the answer. It opens an alert dialog, like deleting from the history (§10.3e) but with a primary action: "Finish this attempt?", that the answer can't be changed afterwards but can still be read, assessed, compared and deleted, and the word count for information, never as a condition. _Keep writing_ comes first and has the focus. _Finish attempt_ becomes "Finishing…" while the text is saved and the attempt completed; the dialog can't be closed meanwhile. A failure stays in the dialog as a danger `Callout` "Not finished" (with _Sign in_ in a new tab when the session ended), and nothing is finished while any text is unsaved. Then the finished answer takes the editor's place, "Attempt finished." shows and is announced, and the focus goes to its heading.
- **Writing check (P10.5a):** the first section after the answer (§9.17).
- **Self-assessment (P10.7b):** a section headed "Assess your answer", before the model answers. One `type-caption` line says every rating is the learner’s own estimate, not an official score, and that saving never changes the answer. For an attempt in progress or a completed one, a `Card` holds a form: four `NativeSelect`s, one per criterion, labelled with the task’s own names (Task Achievement for Task 1, Task Response for Task 2), each with what the criterion looks at as its hint and "Choose a band" then 9 to 1 as options; under each, a native `<details>` "What each band looks like for …", closed at first, lists the four band groups (`type-label` range, muted `type-caption` description, a `border-l-2 border-border` rule). Then _Notes (optional)_ (`Textarea`, up to 2,000 characters) and _Save assessment_ (primary). A rating left out shows its `FormField` error and takes the focus; a failed save keeps every choice and shows a danger `Callout` "Not saved" (with _Sign in_ in a new tab when the session ended); a saved one clears the form, is added to the list from the server’s answer and is announced in a `role="status"` line beside the button. Below, "Your assessments": each a `Card`, newest first, "Assessment 2 (latest)", "Saved 3 days ago · your own estimates", the four criteria and ratings as a two-column `dl` from `sm` (`tabular-nums`), and the notes. No average and no overall band, anywhere. States: "You haven’t assessed this attempt yet." (muted); a warning `Callout` when earlier ones couldn’t be read, which still offers the form; and an archived attempt, which lists its ratings with no form.
- **Your answers to this prompt (Phase 24):** on a completed attempt, once two are completed. The table of §10.3j, headed in `type-subheading` like the sections around it, with _Time_ ("38 minutes", "Not timed"), _Words_ and the latest rating on each criterion under the task’s own names. Under it, _What you wrote in answer 1_. Never beside the editor.
- **Model answers (P10.8b):** a section headed "Model answers". With answers: one `type-caption` line, "Written by Lexora to show one good way to answer. Reading one before you finish will shape your own answer.", then each answer as a native `<details>` card (`bg-card`, `border-border`, `rounded-lg`), closed at first, so the learner chooses when to look. Its summary is "Model answer" (numbered when there are several), "Lexora’s estimate: band 7.5" in `type-caption` (never called an official score) and, in local draft preview only, a `DraftBadge`. Open, it shows the intro (muted), the paragraphs in `type-reading` with each annotated phrase marked (`HighlightedText` spans, `bg-highlight`), and "Why it works": each note quoting its phrase with its kind (Vocabulary, Linking, Grammar, Structure) and, while its sense is published, _See “overall” in Lexora_, which opens a new tab (an `ExternalLink` icon and "(opens in a new tab)" for screen readers), because the draft may hold unsaved text. It is plain markup with no client code, so opening one never touches the editor. States: "No model answer for this prompt yet." (muted), and unavailable, a warning `Callout` "Model answers aren’t available right now" saying the answer isn’t affected. They are read only after the attempt, so a 404 reads nothing more.
- **Completed or archived:** a `Card` with the text as the learner left it and "This attempt can’t be changed.", or "You didn’t write anything in this attempt." No editor. A `type-caption` line above says when it was completed and how long the timer ran ("Completed 3 days ago · Timed for 38 minutes"). _Answer this prompt again_ (outline `sm`) links to the prompt's page while the prompt is visible. There is no delete here: that is in the history. An attempt in progress can be edited even when its prompt is retired.
- **States:** unavailable → a danger `Callout` with _Try again_. An unknown ID, a deleted attempt and another learner's attempt are the same 404, shown inside the shell (§10.3f).

### 10.3e Writing attempt history (`/writing/history`)

Every Writing attempt the learner has started (P9.9a), so any of them can be opened again.

- **Layout:** a back link to the Writing Lab, the standard `PageHeader` ("Attempt history", then "Every Writing attempt you’ve started, the most recently changed first."), then one `max-w-reading` column. The top bar shows _Writing Lab / History_.
- **Rows:** the Writing Lab's rows (§10.3a), with two muted `type-caption` lines instead of one: "Task 2 · 270 words · Timed for 38 minutes", then "Started 12 days ago · Edited 3 days ago" (or "Completed …"). An attempt the learner has assessed has a third: "Your latest estimate, 2 days ago: Task Response 6 · Coherence and Cohesion 7 · Lexical Resource 5 · Grammatical Range and Accuracy 6" (P10.7c), with the task's own criterion names (Task Achievement for Task 1), in the form's order, and no average or overall band. All of them describe the row's link for screen readers. The list never shows the draft's text, nor an assessment's notes.
- **Writing time:** how long the timer ran on the attempt (§10.3d), as stored by the last save. "Not timed" when it never ran; "Timed for less than a minute"; otherwise whole minutes, rounded down, so it never claims time that didn't run: "Timed for 38 minutes", "Timed for 1 hour 5 minutes".
- **Dates:** whole elapsed days, as on the Writing Lab's page. The page is made on the server, which doesn't know the learner's timezone, so there are no calendar dates.
- **Order and length:** the most recently changed first, 20 to a page (P13.6), then `Pagination` when there are more: _Previous_, "Page 2 of 3", _Next_, as in the bank and the Finder. A page past the end shows the last one. When every row of one page has been deleted: "You’ve deleted every attempt on this page." with _See the others_. The Speaking history is the same.
- **States:** no attempts → the Writing Lab's `EmptyState` "No attempts yet" with _Task 1 prompts_ and _Task 2 prompts_; unavailable → a danger `Callout` with _Try again_, which reloads the history. If only the estimates can't be read, the rows show without their third line, under one muted `type-caption` line: "Your latest estimates aren’t available right now. Reload the page later to see them."
- **Loading (P9.10b):** the back link and the header come at once (`loading.tsx`), with three skeleton rows under them: the title, two caption lines, the pill and the delete button's place. `role="status"` and "Loading your attempt history…" for screen readers. No spinner.
- **Deleting (P9.9c):** a ghost trash button (`icon-sm`, 44px below `sm`, `text-subtle-foreground`) under each row's status pill, after the row's link in keyboard order. It has no visible text; its name is "Delete “Working from home”, started 12 days ago", because attempts on one prompt share a name. The Writing Lab's rows have none. It opens an alert dialog (§9.13): "Delete this attempt?", then "“Working from home”, started 12 days ago, and everything saved with it will be deleted. You can’t undo this.", with _Cancel_ and _Delete attempt_. A failure keeps the attempt and says why in the dialog: "Couldn’t delete this attempt. Try again.", "You’re going a little fast…", or "Your session ended…" with _Sign in_. A delete that worked removes the row at once; once the dialog has gone, "Attempt deleted." is announced and the focus moves to the next row's link, else the previous one's, else the empty state's _Task 1 prompts_. The page data is read again, so Back no longer shows the attempt.
- **Not here:** filters, earlier assessments and their notes (on the attempt's page, §10.3d), titles (no title field in the MVP), and deleting from the attempt's page or the Writing Lab, an undo, or deleting several at once.

### 10.3f Writing: page not found and errors

What a Writing page shows when it can't show itself (P9.10a). Both stay inside the shell, so the sidebar and the top bar (_Writing Lab / Attempt_, _Writing Lab / Prompt_) are still there.

- **Page not found:** every 404 on a Writing page: an unknown, malformed, draft or retired prompt, and an unknown, malformed, deleted or another learner's attempt. One page whatever the reason, so it never says whether something exists or whose it is. The standard `PageHeader` ("Page not found" as the eyebrow, "This page isn’t in your Writing Lab", then "The link may be out of date, or the prompt or attempt is no longer available."), then _Go to the Writing Lab_ (primary) and _See your attempt history_ (outline). No icon, `EmptyState` or `Callout`: nothing failed on Lexora's side. Tab title: "Page not found". A URL that matches no route (`/writing/task-3`) gets it too (P13.5). In the areas without a 404 of their own, that is the global one (`app/not-found.tsx`), outside the shell.
- **Something went wrong:** an unexpected error on a Writing page (a read that fails has its own callout on the page). `PageHeader` ("Writing Lab", "Something went wrong"), then a danger `Callout` (`role="alert"`): "This page couldn’t be shown", "It wasn’t something you did, and your saved writing is safe. Please try again." Then _Try again_ (outline), which fetches the page again (`retry`), and _Go to the Writing Lab_ (ghost), which isn't shown on the Writing Lab itself. It never shows the error's message or code.
- **Loading (P9.10b):** skeletons go only where a Suspense boundary can't change a status code: the Writing Lab's attempts (inside the page, after the session check) and the history (`loading.tsx`, below the layout's session check). None goes above the prompt and attempt pages, where a 404 would be sent as a 200, or above the libraries, where a 307 would become a redirect inside a 200; `test/writing-route-states.test.ts` enforces it. Skeletons mirror the rows they stand for, and their pulse stops under reduced motion.

### 10.3g Speaking Lab (`/speaking`)

The start page of the Speaking Lab (P11.1), laid out like the Writing Lab's (§10.3a): the standard `PageHeader`, then _Test parts_ and _Recent attempts_ in one `max-w-reading` column.

- **Test parts:** three neutral `Tile`s, side by side from `sm`, each with what the part is, opening its library (§10.3h).
- **Recent attempts:** the five most recently changed, in the Writing Lab's list (`AttemptList`), without a status pill. Each row is one link named by its question, with "Part 2 · 1 minute 20 seconds recorded · Saved 3 days ago", or "No recording".
- **States and loading:** as in the Writing Lab: _No attempts yet_ with a button for each part, a danger `Callout` with _Try again_, and three skeleton rows.

### 10.3h Speaking question libraries (`/speaking/part-1`, `/speaking/part-2`, `/speaking/part-3`)

One screen for the three parts (P11.2), laid out like the Writing libraries (§10.3b): the standard `PageHeader` ("Speaking Part 2", then what the part is), the topic filter with counts, and `Card`s in one column, two from `sm`, easiest first. The top bar shows _Speaking Lab / Part 2_.

- **Question cards:** the question (`type-subheading`), "Health · Beginner" and "About 30 seconds" in muted `type-caption`, and a `DraftBadge` on drafts, which only local draft preview shows. The whole card is one link to the question (§10.3i).
- **Cue cards (Part 2):** also every point of the card, as a bulleted list under "Talk about:", and "1 minute to prepare · speak for up to 2 minutes".
- **Part 3:** questions sit under the Part 2 card they follow: "After the Part 2 card" as an overline, then the card's question as an `h2` in `type-heading`. Questions whose card isn't published come last, under _Other questions_.
- **States:** as in Writing: an `EmptyState` with _Browse language for Part 1_, one line with _Show all_ for an empty topic, and a danger `Callout` with _Try again_.

### 10.3i Speaking question page (`/speaking/questions/[id]`)

One question, as the learner practises it (P11.3).

- **Layout:** a back link to its library, the standard `PageHeader` ("Speaking Part 2" as the eyebrow, with a `DraftBadge` on a draft; the question as the title; "Technology and media · Intermediate"), then one `max-w-reading` column. The top bar shows _Speaking Lab / Question_.
- **Question card:** a cue card's points under "Talk about:", the times in `type-label`, the follow-up questions as a bulleted list, and, in Part 3, a link to the Part 2 card it follows.
- **Timers (P11.4):** a section headed "Timers" ("Timer" without preparation), "Optional: you can practise without them.", then a bordered `bg-card` box with a row for each: _Prepare_ (Part 2 only) and _Speak_, with their times. Each row is the Writing timer's countdown (`Countdown`, §10.3d) at the question's own length, which can't be changed. Starting one pauses the other. Running out says "Time’s up" and does nothing else: it never starts speaking for the learner or stops a recording. They last while the page is open.
- **Recorder (P11.5):** a section headed "Record your answer", "Optional. The recording stays in this browser: Lexora never uploads it. Clearing the browser’s data deletes it." One button starts and stops: default "Start recording", then outline "Stop recording" beside a `bg-danger` dot, "Recording" and the time so far. The browser asks for the microphone only on that press ("Allow the microphone when your browser asks."). Afterwards the browser's own audio player stands in its place, under "Your recording · 48 seconds", with an outline "Discard recording", which gives the focus back to the start button. If the stop button had the focus, it goes to the recording's group. No browser support shows an info `Callout`; a refused, missing or busy microphone and an empty recording each show a warning `Callout` with what to do, and the button says "Try again". A recording stops by itself, and is kept, after 10 minutes, and when the learner leaves the page.
- **Transcription (P11.9):** a section headed "Transcribe as you speak", "Optional. Your browser writes down what you say, and may send your voice to its maker’s servers to do it. Lexora gets only the text, when you check or save it." An outline button starts and stops it, with "Listening" beside it; words the browser hasn't settled on show below in muted `type-body`, hidden from screen readers. Settled words land in the _Transcript_ field of the form below, where they can be edited. A browser without it says so and shows no button. A problem, or a full transcript, stops it with a warning `Callout` that says what to do.
- **Save your attempt (P11.7b):** a section headed "Save your attempt", "With or without a recording. You can change what you write here later.", then one bordered form. _Rate yourself (optional)_ is a fieldset of four selects (Fluency, Vocabulary, Grammar, Pronunciation), 9 to 1 or "Not rated", each with a question to ask yourself as its hint, under "Your own estimates from 1 to 9, not an official score. Rate all four, or none." A transcript field comes first and notes last, then _Save attempt_, which opens the attempt's page. If this browser can't keep the recording, nothing is saved: a warning `Callout` says why and offers _Save without the recording_. Any other failure keeps everything entered.
- **Check your transcript (Phase 22):** after the form, the check in §9.17.
- **Useful expressions:** a section headed "Useful expressions", with "Choose two or three to try in your answer. You don’t need them all." Groups are native `<details>` cards with their number of expressions: the question's topic first, open, then up to six functions ("Giving examples"), closed. Each expression has its term (`type-term-sm`), which opens its language page in a new tab because this page may hold an unsaved recording, its meaning in muted `type-caption`, and the bank's save button as an icon (44px below `sm`).
- **Loading:** the question comes at once; the expressions stream in after it, in place of three skeleton bars with "Loading useful expressions…" for screen readers.
- **States:** if only the expressions can't be read, an info `Callout` says so and the question still works. An unknown, draft or retired question is the Speaking Lab's own 404, inside the shell; it and the error boundary look like Writing's (§10.3f).

### 10.3j Speaking attempt and history (`/speaking/attempts/[id]`, `/speaking/history`)

- **Attempt page (P11.8):** a back link to the history, a `PageHeader` ("Your attempt · Speaking Part 2"; the question; its topic, difficulty and when it was saved), then a cue card's points, _Recording_, _Transcript and self-assessment_ (the same fields as when saving, with _Save changes_ and "Changes saved."), the transcript check (§9.17), the expressions used and the comparison below, and _Practise this question again_, unless the question is no longer published.
- **Expressions you used (Phase 26):** when the attempt has a transcript. One bordered list of the question's useful expressions found in it, in the order they were said: the term as on the question page (§10.3i, opens in a new tab), "once" or "3 times" in muted `type-caption` at the right, its meaning, and the learner's own words with the expression under the highlighter. The line above says that only words are matched. No total and nothing about expressions not used. None: one muted line, "None this time. …". If they can't be read: a warning `Callout`, "The expressions aren’t available right now".
- **Your answers to this question (Phase 23):** once there are two. A `ui/table`, newest first, in plain-case headings: the answer (a link, or "Answer 3 (this one)", with when it was saved under it), _Recording_, _Words_ and the four ratings, right-aligned and mono. A missing figure is a dash, read out as "No transcript" or "Not rated". The line above says that the ratings are the learner's own and that longer isn't always better; no colour or arrow marks a change. The table is `lexora/answer-comparison`, shared with Writing (§10.3d). With less than 672px of room it scrolls inside a named keyboard stop, with the first column in view and a line that says so. Under it, _What you said in answer 2_ opens the transcript of the answer before. If they can't be read: a warning `Callout`, "Your other answers aren’t available right now".
- **Model answers (Phase 28):** the Writing Lab's section (§10.3d, `components/model-answers`), last before _Practise this question again_, under a `type-heading` like the sections around it. Its line is "Written by Lexora to show one good way to answer. Yours can be just as good and different.", with no estimated band. None: "No model answer for this question yet." It shows only on a saved attempt, so the learner speaks first.
- **Recording states:** a skeleton while it is read; the player; "You saved this attempt without a recording."; an info `Callout`, "This recording isn’t in this browser", when it was made elsewhere or the browser's data was cleared; a warning `Callout` with _Try again_ when the browser can't open it. The rest of the page works in every state.
- **History:** built like Writing's (§10.3g): rows without a status pill, with "Part 2 · 1 minute 20 seconds recorded", when it was saved and changed, and "Your estimates: fluency 6, …" when rated. Each has the delete button and dialog, which are shared (`DeletableAttempts`); the dialog says that the recording in this browser goes too. The Speaking Lab's _View all_ opens it.

### 10.3k Progress (`/progress`)

What the learner has done and how it's going (P12.4–P12.6): numbers and lists from their own records. What each number means is in ARCHITECTURE §9.2.

- **Layout:** one column at `max-w-reading`, no tiles. Sections, each an `h2` with an optional `text-ink` link at the right: _Last 28 days_, _Vocabulary_, _Writing_, _Speaking_, _Reading_, _Recent activity_.
- **Last 28 days:** one line without zeros, "18 review answers · 2 Writing attempts · 1 Speaking attempt · 1 Reading attempt", or "No practice in this time. Your earlier work is below." Never days in a row.
- **Vocabulary:** Home's bank line (`BankLine`), the trend, and Home's recurring mistakes (`MistakeList`).
- **Trend (`lexora/recall-trend`):** the page's only chart: right answers in reviews, week by week. A bordered figure with a caption that gives the first and last week in words, a 96px SVG line in `stroke-ink` with a dot for each week between two `border` lines ("All right", "None right"), and _Show the data as a table_. The drawing is hidden from screen readers. Hidden below three weeks of five answers. Counts, never percentages.
- **Writing and Speaking:** a line for each task or part tried ("Task 2: 2 attempts, 1 finished"; "Part 1: 3 attempts, 2 recorded"), then _Your latest estimates_: up to five rows (`AttemptRow`) opening their attempts, each rating beside the one before it when it changed ("Fluency 6 (was 5)"), under "Your own ratings from 1 to 9, not official scores." No average and no combined score. Before the first attempt, one line links to the lab.
- **Reading (P33.1):** "3 attempts, 2 checked", then _Your latest results_: up to five rows, "9 of 13 correct · Timed for 24 minutes · Checked 3 days ago" (no time when the timer never ran), under "Right answers, not an IELTS band." No average, percentage or trend, and no "was": a passage done again after seeing its answers gives a higher score.
- **Recent activity:** the twelve latest events as `AttemptRow`s, each opening its attempt, Practice or the bank: "Answered 5 review questions", "Saved 3 meanings", "Started “…”", "Finished “…”", "Assessed “…”", "Answered “…”", "Checked “…”".
- **New learner:** one highlighter panel, "Nothing to show yet", with four ways to start. No zeros.
- **Unavailable:** a danger `Callout` with _Try again_.

### 10.3l Reading Lab (`/reading`, `/reading/passages/[id]`)

- **Start page (P31.2):** the standard `PageHeader`, then _Passages_ in one `max-w-reading` column: cards as in the Writing libraries (§10.3b), two across from `sm`. Each card says the title, one line about the passage, "Transport · Intermediate" and "13 questions · about 20 minutes", with a `DraftBadge` on a draft. No filters while there are few. _Recent attempts_ follow, streamed, as in the other labs.
- **Passage page (P31.2):** a back link, the title and its one line, then a card headed "What you’ll do": each question type with its number of questions, then topic, difficulty, length and suggested time. The passage's text isn't here: it opens beside the questions, in an attempt.
- **Attempt page (P31.3):** a back link, the title and its facts, then two `bg-card` panes: the passage and the questions. From `xl` they are side by side, each `h-pane` with its own scrolling and keyboard focus. Below `xl` one shows at a time under a segmented control (_Passage_ / _Questions_) that sticks under the top bar; the page returns to where each was left.
- **Timer (P33.4):** Writing's countdown (`lexora/attempt-timer`, §10.3d) at the passage's suggested time, in a bar that sticks under the top bar, so it is in reach from both views: beside the segmented control below `xl`, on its own above both panes from `xl`. Optional: it never starts by itself. Below `sm` it is `compact`: 44px icon buttons whose words only a screen reader hears, beside the control from 360px and on a second line at 320px. Running out says "Time’s up" and submits nothing ("Nothing is submitted, and your answers keep saving."). A checked attempt has no timer.
- **Questions:** numbered across the groups. Each group says "Questions 1–5", its type and what to do. Choices are native radios in bordered rows: `bg-ink-soft` with an `ink` border when chosen, beside each other for True / False / Not Given. A sentence to complete shows its gap as a line ("blank" to screen readers) above an `Input` without spell check.
- **More question types (P34.1–P34.3):** _Yes / No / Not Given_ looks like _True / False / Not Given_. A _summary_ is a bordered block with its own title: the fields (`w-40`) stand in the text, each after its question's number, with room between the lines (`leading-12`). The two _matching_ types use a full-width `NativeSelect` (`lg`), whose first choice ("Choose a heading") takes an answer back. The list of headings stands in a bordered block above its questions, numbered i, ii, iii.
- **Paragraphs' letters (P34.3):** bold before the text, only when a question names a paragraph. _Read paragraph B_ (outline `sm`) under a heading question goes to that paragraph, at its top and focused, and _Back to question 2_ under it returns. On a phone both switch the view.
- **An opinion piece:** a passage with _Yes / No / Not Given_ says so among its facts: "Education · Advanced · An opinion piece".
- **Saving:** "4 of 13 answered", then the save status as in Writing (§10.3d, `lexora/autosave-indicator`), in Reading's words.
- **Checking (P31.4):** _Check answers_ opens an `alertdialog` that names the empty questions and says the answers can't be changed afterwards. _Keep working_ has the focus first.
- **Result:** the score is the pane's heading (`type-heading`) and takes the focus once. Under it, how long the timer ran, in Writing's words (§10.3e): "Timed for 24 minutes · Checked less than a day ago.", or "Not timed". Each question has a bordered verdict with an icon and words: _Correct_ (`success`), _Not correct_ (`danger`), _No answer_ (`border-strong`), then the learner's answer, the right one, the reason and _Show in the passage_.
- **Evidence:** the exact words in a `mark` with `bg-highlight`, centred and focused, with _Back to question 5_ under the paragraph. On a phone both buttons switch the view.
- **Useful expressions (P32.3):** last in the result, after checking only, with an underlined link beside the score. One bordered `bg-card` list as in the Speaking Lab: the term linked to its language page in a new tab, its meaning (`type-caption`), a `SaveIconButton`, the passage's sentence with the words in a `mark`, and _Show in the passage_, which works as for evidence (_Back to “rely on”_). When the language can't be read, a warning `Callout`; without expressions, nothing.
- **History (P31.5):** as in the other labs: rows with a status pill, the time beside the score when the timer ran (P33.4; nothing when it didn't, as in Progress), a delete button that asks first, and `Pagination`.
- **Full practice (Phase 35):** on the start page, a section after _Passages_ with the same cards, only when there is a test. Its own page says the rules in a card before anything starts, then _Start the 60 minutes_ or _Continue your practice_.
  - **The sitting** is the attempt page with a line above the segmented control in the sticky bar: the three passages as toggle buttons (outline `sm`; the chosen one `bg-ink-soft` with an `ink` border; below `sm` only the number, 44px square) and the clock at the right (`type-subheading`, `tabular-nums`; "Time’s up" in `warning` with an icon). The passage's heading says which one it is. The questions are numbered 1 to 40.
  - **After the questions:** how many are answered in each passage, _Go to passage 2_ (outline) and _Hand in_, which asks first and names the empty questions, or counts them when there are more than eight. When the time is over, a line says that nothing is locked.
  - **Its result:** the score, then the score within the time when it was handed in late, or how long it took. Then a card for each passage, which opens its reasons, and a list with the score for each question type. No band.
  - **In lists** a sitting is one row: "28 of 40 correct, 24 within the time · Checked 3 days ago".
- **States:** no passages yet (`EmptyState`); a danger `Callout` with _Try again_ when they can't be read; the Reading Lab's own 404, inside the shell, for an unknown, draft or retired passage.

### 10.4 Language detail (`/language/[slug]`)

- **Public page**, rendered from the published content in PostgreSQL for everyone; nothing learner-specific is rendered on the server. Only sections with authored content appear.
- **Header:** _Back to search_ (to the results this tab last showed, kept in `sessionStorage`; otherwise to `/finder` for learners, `/explore` for visitors; same label, so nothing shifts); category (from the item's kind); the term in `type-term-display` (wraps on narrow screens); part of speech, and "n meanings" when there are several; spelling variants ("Also spelled analyze (US)") with the authored regional note; _Save to language bank_ (outline → secondary "Saved" in ink) when the item has one meaning. With several meanings, the header says each is saved on its own, and each meaning block has its own _Save this meaning_ (`sm`) beside its heading. Every save button's accessible name says exactly which meaning it saves ("Save “significant — having a real effect” to your language bank").
- **At a glance:** part of speech, register, level (CEFR), strength, skills, IELTS relevance and tasks. One meaning: a sticky card at `xl`, a compact two- or three-column strip below `xl`. Several meanings: a _Meanings_ list (sticky at `xl`, in the header below) linking to each meaning, and the strip inside each meaning. The strip is always a bordered `bg-card` panel, never a `bg-muted` well, so the `bg-muted` register and skill tags inside it stay visible.
- **Several meanings:** each is a bordered block, "Meaning 1 · having a real effect" (`h2`, anchor `#sense-<key>`), holding that meaning's own sections (`h3`). Relations, patterns, examples and mistakes never move between meanings.
- **Sections per meaning, divided by hairlines, in this order:**
  1. Meaning (the definition)
  2. When it works best (muted well with lightbulb) and Don't use it when… (warning callout)
  3. How it links ideas (linkers: what it links, position, punctuation)
  4. Patterns (preposition patterns with notes, sentence frames) as mono chips
  5. Common collocations (2-column grid: phrase, pattern, note; linked when the collocation has its own page)
  6. Examples (segmented All / Writing / Speaking when both exist; highlighter on the authored spans; IELTS task caption)
  7. In writing and speaking (the authored skill note)
  8. Common mistakes (`MistakeRow`s with the mistake type)
  9. Related language (grouped by relation — Similar meaning, Stronger, Alternatives, More formal, More natural… — each term linked, to the right meaning when the target has several, with its note)
- **Footer:** the content source.

---

### 10.5 Authentication screens (`/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email`)

Authentication should be calm and quick, and should look like Lexora rather than a template.

- **Frame:** two columns from `lg`.
  - The left panel is `bg-sidebar` with a hairline edge. It holds the logo, a sample language card (category badge, a `type-term-display` term, a serif example with the highlighter, a caption) and the product promise.
  - The form sits on the canvas, centred at `max-w-sm`.
  - Below `lg` only the form column remains, with the logo above it.
- **Header:** `type-title` ("Sign in", "Create your account") plus one `type-reading` line.
- **Fields:** `Input size="lg"` (44px), `FormField` labels, and correct `autoComplete` values (`email`, `current-password`, `new-password`, `name`). Password fields have a show/hide toggle (ghost icon button with `aria-pressed`).
- **Validation:** Zod mirrors the server rules. Fields validate on blur and on submit, and errors clear on edit. A password hint ("At least 8 characters…") is shown until there's an error.
- **Submitting:** the full-width primary button shows a spinner with "Signing in…" or "Creating your account…". The fieldset is disabled and `aria-busy` is set.
- **Before the page is ready:** the submit button is disabled until React has taken over the page, so neither a click nor the Enter key can send the form before its checks run. Each form also says `method="post"`, so a form the browser sends by itself never puts an email or password in the address.
- **Messages:** callouts appear above the form.
  - Invalid credentials (danger, deliberately generic: "Email or password is incorrect.")
  - Rate limited (danger)
  - Network failure (danger)
  - Session ended (info)
  - Signed out (success)
  - Account already exists (info, with a _Sign in instead_ link)
  - Password changed (success: "You’ve been signed out on every device. Sign in with your new password.")
- **No dead ends or fake links:** each screen links to the other and keeps the `next` destination. Sign-in has a right-aligned _Forgot password?_ link under the password field.
- **Forgot password:** one email field and _Send reset link_. Every address gets the same answer, a success callout: "If an account exists for … we’ve sent a link … It works for 1 hour." It also offers _try again_ and _Back to sign in_. Only a rate limit or a transport failure shows an error.
- **Choose a new password** (from the email link): _New password_ (with the sign-up hint) and _Confirm new password_ (`autoComplete="new-password"`, show/hide toggles, "The passwords don’t match"). The page says up front that the learner will be signed out everywhere. An expired, used or missing link replaces the form with a danger callout ("This link can’t be used — reset links work once, for 1 hour") and _Send a new link_.
- **Verify email** (from the email link): "Verifying your email…" (spinner, `role="status"`), then one of:
  - _Your email is verified_ (success), with _Continue to Lexora_ for a signed-in browser or _Sign in_ otherwise. Verifying never signs anyone in.
  - _This link has expired_ / _This link isn’t valid_ (warning), saying the account works as normal, with a way to send a new link.
  - A temporary failure (danger), with _Try again_.

  Messages always reassure the learner that the account works, and never frame verification as required.

- **Pages without a valid session:** an app URL with no valid session goes to sign-in with the destination remembered, and returns there after signing in.

### 10.6 Settings (`/settings`)

One column, at most `max-w-3xl` (768px), inside the standard page frame and left-aligned with other pages' headers. `PageHeader` "Settings", "Manage your profile, learning goals, appearance and account.", then four sections divided by `border` hairlines (`py-10`). Each section stacks its `type-heading` title and one muted line directly above its controls; there's no side column.

1. **Profile:** the name (`max-w-md`), with an outline _Save name_ on the same row at the input's 40px height. A hint says where the name appears.
2. **Learning goals:** the one panel on the page (`ui/card`), so it reads as the main section. Target band (`NativeSelect`, the empty option "Choose your target band") and test date (`Input type="date"`, hinted "Optional…") side by side from `sm`. Focus (a segmented radio group: Writing / Speaking / Both / Not set; the chosen segment is outlined and shows a tick before its label, as ThemeChoice does) has its own row: one row from `sm`, a 2 × 2 grid of 44px segments on phones. The card footer holds the status line and the page's one primary button, _Save goals_. The description says truthfully that nothing uses these values yet.
3. **Appearance:** the `ThemeChoice` control (§9.5). It applies at once, so it has no save button and no status line; the description says the choice stays in this browser.
4. **Account:** a definition list between `border-subtle` hairlines: email with a verification pill (_Verified_: success with a check; _Not verified_: muted with a dot — text, never colour alone), and member since. While unverified, an info `Callout` follows: "Your email isn’t verified yet", "Verify it to help keep your account secure. Lexora works fully either way.", an outline _Send verification email_ and a polite status line: sent (with the address and the 24-hour validity), already verified, rate limited, or not sent. Then _Sign out_.

Each form saves on its own. Its button shows a spinner and "Saving…" while pending, then a polite success line with a check ("Name updated.", "Learning goals saved."). Values stay as saved (no form reset), server validation errors appear inline and take focus, and a failed save shows a danger `Callout` (`role="alert"`) in that section. Prompts and empty options are never stored: empty saves as "not set". The Account heading keeps `id="account-title"` (Home links to it) and clears the sticky top bar with `scroll-mt-20`.

### 10.7 Public discovery (`/`, site frame, save gate)

The first thing a visitor sees is the product working, not a sign-up form (UX principle 11).

- **Site header:** 56px, sticky, hairline bottom, `bg-background/95` with blur — the public sibling of the app top bar. Logo · _Explore_ · _How it works_ on the left; _Sign in_ (ghost) and _Get started_ (primary) on the right. Signed-in learners see _Open Lexora_ instead. The current page's link is underlined (2px) and has `aria-current="page"`, in the header and in the menu sheet. Below `md` the two links move into a right-hand `Sheet` behind a menu button; the account buttons stay visible. One row at every width from 320px: below `md` the gap between the logo and the account buttons is 4px (24px from `md`) and _Sign in_ has 8px at its sides (10px from `md`), so the row fits in a wide fallback font too, before Inter arrives.
- **Site footer:** `bg-sidebar`, logo, the product promise, a short link row and the `ThemeChoice` control.
- **Landing page, in order:**
  1. **Hero:** overline, `type-display` "Find the English you mean.", one `type-reading` line, the hero `SearchField` (placeholder "What are you trying to say?"; the submit button is icon-only below `sm` so the placeholder fits), and the six example searches as pills linking into Explore.
  2. **Showcase:** a real result — the fit guide plus two saveable result cards for "better word for important".
  3. **How it works** (`#how-it-works`, `bg-sidebar`): three numbered cards — describe, see how it's used, save and practise.
  4. **Context tool:** "Choose the word that fits the sentence", the interactive gap sentence.
  5. **Then use it in your own answers** (`bg-sidebar`, P13.9): four cards in the style of _How it works_, two across from `md`, for the Writing, Speaking and Reading Labs and Progress. Each has its name as a link (a visitor signs in first) and three lines that say only what the page does.
  6. **Closing call to action:** "Keep the language you find", "A free account saves language to your own bank and brings it back for review when it's due.", then _Create free account_ / _Keep exploring_ (or _Open Lexora_ when signed in).
     Sections are separated by hairlines with `py-14 sm:py-20` rhythm, content at `max-w-page`; the hero sits at `max-w-3xl`.
- **Save gate:** a `Dialog`, not a page. Ink bookmark icon, `type-heading` "Save this to your Language Bank", one line on what an account adds ("Create a free Lexora account to save language and review it when it's due."), the term being saved in a muted well (`type-term-sm`), a caption promising the return, and _Create free account_ (primary) + _Sign in_ (outline) in the dialog footer — stacked with the primary on top below `sm`, primary on the right from `sm`, and the primary first in keyboard order. Closing it changes nothing.
- **Return:** after signing up or in, the visitor lands back on the same URL; the save completes and the save notice below appears.
- **Save and remove notices** (everywhere a meaning is saved or removed, the bank included): a calm notice at the bottom of the viewport for five seconds (`role="status"`).
  - Saved: "Saved “term” to your language bank. It's ready to review." and an _Open language bank_ link. The second sentence appears only when the server says the meaning is due now (`review: "ready"`); saving one already scheduled says only that it was saved. No reminder is promised.
  - Removed: "Removed “term” from your language bank. Its review history is kept."
  - Failures keep their wording: the rate limit, "can no longer be saved", "Couldn't update…", offline.

### 10.8 Account email

Verification and password-reset emails (`src/server/email/templates.ts`) are deliberately plain: one card of at most 480px on the canvas colour, the Lexora wordmark, a heading, one sentence, a single charcoal button, how long the link works, the link in full as a fallback, and a muted line on what to do if it wasn't you. Email clients ignore CSS variables, so the templates copy a handful of values from `tokens.css` (canvas, card, border, foreground, muted foreground, primary, ink) into one documented constant, and use system fonts. They never include the account's name or anything else a sign-up form accepted. They contain no marketing and no tracking, and never claim an account is compromised.

## 11. States checklist

Every data-backed view ships with:

- **Empty:** first use, and no results.
- **Loading:** a skeleton matching the layout.
- **Error:** a danger callout with retry, in plain language.
- **Partial:** stale or offline, where relevant.
- **Disabled:** a recessed fill and disabled text, with an explanation nearby if it isn't obvious.

---

**A whole page that can't be shown** (`lexora/page-failed`, P13.4): outside the shell, when a layout itself fails, for example while the session can't be read. `type-title` "Lexora isn’t available right now", one muted line that saved work is safe, and _Try again_, which reloads. An error inside one page is shown inside the shell instead.

## 12. Accessibility

- WCAG 2.1 AA contrast minimum; the playground verifies it live for every token pair.
- Every interactive element has a **visible focus** state (ink ring).
- Targets are ≥ 24×24px (WCAG 2.2). Primary touch targets on mobile are ≥ 32–44px.
- Colour is never the only signal (labels, icons, text). Toggle state is exposed with `aria-pressed` or `aria-current`. A change of fill, of text colour or of an already visible border's colour doesn't count on its own; a mark, an outline or bar that appears, an underline, a heavier weight or words do (P17.1).

  **Selected, pressed and current states:**

  | Control                             | State           | Signal besides colour                                      |
  | ----------------------------------- | --------------- | ---------------------------------------------------------- |
  | Segmented tabs (`ui/tabs`, default) | `aria-selected` | A 1px `border-input` outline on the active segment         |
  | Underline tabs (`ui/tabs`, line)    | `aria-selected` | A 2px bar under the active tab                             |
  | Focus choice (Settings)             | checked radio   | The outline, and a tick before the label                   |
  | ThemeChoice                         | checked radio   | The outline, and a tick in place of the icon               |
  | FilterChip                          | `aria-pressed`  | A tick (in place of the category dot)                      |
  | FilterChipLink                      | `aria-current`  | A tick                                                     |
  | ChoiceOption, selected              | —               | A dot mark and hidden "Your choice"                        |
  | ChoiceOption, verdicts              | —               | A check or cross, and hidden text                          |
  | Context-tool answer                 | `aria-pressed`  | A dot mark after the word                                  |
  | Spelling help (Writing)             | `aria-pressed`  | The words _On_ / _Off_                                     |
  | Save buttons                        | `aria-pressed`  | The icon becomes a ticked bookmark; the label says _Saved_ |
  | Show password                       | `aria-pressed`  | The icon and the name change                               |
  | NavItem                             | `aria-current`  | A semibold label; in the icon rail, a 2px ink bar          |
  | Site header links                   | `aria-current`  | A 2px underline, in the header and the menu sheet          |
  | Breadcrumb, current page            | `aria-current`  | Plain text in last place, not a link                       |
  | Menu and sheet triggers             | `aria-expanded` | The open menu or sheet itself                              |

  The command palette's highlighted row is a focus indicator that moves with the arrow keys, not a selection, and keeps its fill.

- Radix primitives provide focus trapping, ARIA and keyboard behaviour. Don't break them when restyling.
- **Overlays return focus to what opened them.** `DialogContent` and `SheetContent` remember the element focused when they open (`ui/use-return-focus`), because Lexora opens overlays from state rather than a Radix `Trigger`. The buttons that open them say so with `aria-haspopup="dialog"`, plus `aria-expanded` when they toggle.
- **Failed submits move focus to the first invalid field** (`focusFirstInvalid` in `lexora/form-field`), whose error is wired by `fieldAria`. Form-level errors are `role="alert"` callouts; success and progress messages are polite `role="status"` text.
- **Live regions are mounted empty, then filled**, so updates that arrive with a re-render (search results, save notices) are read out.
- Landmarks (`header`, `nav`, `main`), one `h1` per page, logical heading order.
- `prefers-reduced-motion` is respected globally.

---

## 13. Changing the system

1. Propose the change here (a token or component spec).
2. Implement it in `tokens.css` / `typography.css` / the component.
3. Update `/design-system` so it can be reviewed visually.
4. Add any new colour pair to `src/styles/tokens.test.ts`, which checks it in both themes (the playground also shows contrast live).
