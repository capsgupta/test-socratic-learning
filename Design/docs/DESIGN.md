# Ponder: design guide

The exact values are in `design/tokens.json`. Visual reference: `design/reference/Main.dc.html` (the app) and `design/reference/Curriculum.dc.html` (the curriculum map). Inspiration: the Khanmigo layout (sidebar + tutor chat + quick-reply chips) and ChatGPT study mode (a question card with choices + "Why do you think so?"). Don't copy either product's branding.

## Look
Calm, bright and friendly without being babyish. A light blue-grey background, white surfaces, dark navy text, a teal brand color, and one color per subject. Lexend throughout. No gradients, no emoji, no mascot. Icons are simple inline SVGs (`assets/`).

## Components
| Component | Spec |
|---|---|
| Subject tile | 36px square, radius 10, subject color, white bold initial |
| Sidebar subject row | min-height 56, radius 12; the active one gets a #EEF3FA background + a 1px border in the subject color |
| Rank card | #1B2433 background, radius 16, star #F5C84C, 10px progress bar (track #3B4658, fill #F5C84C), badge pills with a gold outline |
| Points chip / Streak chip | 36px pill; points: #FFF4CC/#E8C547/#5C4300 with the star icon; streak: #FDEBE3/#F2B28F/#7A3407 with the flame icon |
| Level pills | 32px circle-pill; done = filled brand color + white text; current = white + brand border; upcoming = #EEF1F6 |
| Tutor bubble | white, 1px #DCE3EE, radius 4/18/18/18, 40px "P" avatar (brand color, radius 12) |
| Student bubble | #1B2433 background, white text, radius 18/4/18/18, aligned right |
| Hint bubble | #FFF8EB / #F0C36B, label "HINT k OF 3" in #7A4B0C |
| Nudge bubble | #F3F0FF / #CFC6F5, label "THINK ABOUT IT" in #4C3A9E |
| Follow-up bubble | #E6F4F2 / #A7D7D0, label "FOLLOW-UP" |
| Points bubble | #FFF8E1 / #E8C547, label "+N POINTS", body = a cheer line + the breakdown "Correct +10 · First try +5 …" |
| Answer card | white, 1px #C9D3E1, radius 18, padding 22/24, soft shadow; choice rows 48px tall with a radio ring; textarea with radius 12 and a 1.5px #9AA8BC border |
| Buttons | primary: brand fill, white, 48px, radius 12; hint: #FFF8EB fill, #B7791F border, #7A4B0C text; secondary: white with a #9AA8BC border |

Bubble labels: 12px, bold, uppercase, letter-spacing 0.6px.

## Motion (light touch)
- New messages fade and slide up 8px (150ms).
- The points chip pops (scale 1 → 1.15 → 1, 300ms) when points are added; the rank bar animates its width.
- On a new badge, a small toast at the top of the chat.
- Respect `prefers-reduced-motion`.

## Responsive
- 1024px and up: sidebar + content side by side.
- Below 1024px: the sidebar collapses into a top bar with a subject menu, and the rank card moves into a drawer.
- 390px phone: the chat goes full width, the avatar gutter drops to 0, and the answer card goes edge to edge.
