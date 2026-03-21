# FIGMA — Greeting Screen

**Project:** AVE — Avatar Virtual Engine
**Screen:** Greeting / Session Start
**Reference:** Baldur's Gate 3 dialogue UI + Roman imperial aesthetic

---

## Mood

Dark atmospheric tavern-at-night energy. Roman stone, candlelight from below, cold darkness above.
BG3 dialogue screen as the interaction pattern. Imperial Rome as the visual language.

---

## Layout

### Top third — Greeting

Large heading: `Ave,` — aged serif, gold, slightly weathered.
Inline text input immediately following on the same visual baseline.

```
Ave, [ enter your name ]
```

Placeholder: `enter your name`
Filled state: `Ave, Sem`

The input feels like carved stone — not a modern SaaS field.
Space waiting for a name to be inscribed.

Subline below, centered, small italic amber:
> *The empire remembers only what is stored.*

---

### Center — Atmosphere

Faint laurel wreath watermark centered behind the `Ave,` heading.
Low opacity. Texture, not decoration.

---

### Bottom third — Dialogue Cards

Four BG3-style choice cards, stacked vertically.
Each card: dark panel, left accent bar in amber/gold, subtle hover glow.

| # | Label | Subtitle |
|---|---|---|
| 1 | `ave claude` | Load governance. Begin session. |
| 2 | `ave oKtavian` | Address the Emperor directly. |
| 3 | `ave cowork` | Bootstrap context. Ready the empire. |
| 4 | `[ your text ]` | *(open input — speak freely...)* |

Card 4 is dimmer, italicized placeholder, no fixed label.
Feels like BG3's free-type dialogue option — the wild card.

---

## Typography

| Role | Font | Style |
|---|---|---|
| Heading `Ave,` | Cinzel or Trajan | Roman capitals, gold, weighted |
| Body / subtitles | Inter or Outfit | Muted white/grey, regular |
| Input placeholder | Same as body | Amber 40% opacity |
| Subline | Same as body | Italic, amber muted |

---

## Color Palette

| Token | Hex | Usage |
|---|---|---|
| `--bg` | `#0A0C12` | Page background |
| `--surface` | `#111520` | Cards, input fields |
| `--gold` | `#C9A84C` | Headings, card accent bars, active states |
| `--amber-glow` | `#E8A838` | Hover halos, low opacity fills |
| `--text-primary` | `#E8E4D8` | Main text — warm off-white, parchment |
| `--text-muted` | `#6B6858` | Subtitles, placeholders, version mark |
| `--border` | `#2A2D3A` | Card borders, dividers |

---

## Component Specs

### Greeting Input
- Height: 56px
- Background: transparent or `--surface` at 60%
- Border-bottom only: 1px `--gold` at 50%
- Font: Cinzel, same size as heading
- Caret color: `--gold`
- No box shadow, no rounded corners — inscription aesthetic

### Dialogue Card
- Height: 64px
- Background: `--surface`
- Border: 1px `--border`
- Left accent bar: 3px solid `--gold`
- Padding: 0 20px
- Hover: `--amber-glow` at 8% background, accent bar brightens
- Active/pressed: slight inward shadow, gold text

### Free-text Card (card 4)
- Same dimensions as dialogue card
- Opacity: 70% of standard card
- Label: italic, `--text-muted`
- Contains inline input on focus

---

## Details

- **Vignette:** Subtle on all four edges — darkest at corners
- **Laurel watermark:** Centered, `--gold` at 6% opacity, behind heading
- **Version mark:** `v0.0.1` bottom-right corner, `--text-muted`, 11px
- **Background texture:** Stone/parchment noise overlay at 3-5% opacity
- **Ambient glow:** Warm amber radial gradient from bottom-center, very subtle — candlelight source
