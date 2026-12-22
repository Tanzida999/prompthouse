-- =====================================================================
-- Seed: 6 sample prompts (1 free, 5 premium). Safe to re-run.
-- Shipped as a migration so every environment starts with a catalog;
-- unpublish or edit them in /admin.
-- Thumbnails point at /public/seed/*.svg; upload real media via /admin.
-- =====================================================================

insert into prompts
  (slug, title, short_description, long_description, type, tier, tone, tags, tools, price_cents, thumbnail_url, is_published, sort_order)
values
(
  'velvet-scroll-hero',
  'Velvet Scroll Hero',
  'A full-bleed WebGL gradient hero that melts and re-forms as you scroll, with a word-by-word headline reveal.',
  'A drop-in hero section built around a single fragment shader. Colours flow like velvet under light; scroll progress drives distortion, zoom and a staggered headline reveal. It ships with a static fallback for reduced motion and low-power devices, pauses when off-screen, and holds 60fps on a mid-range phone.

Use it as the first impression for a product launch, a studio site or a personal portfolio.',
  'section', 'free', 'dark',
  array['hero', 'webgl', 'shader', 'scroll'],
  array['Claude Code', 'Cursor'],
  0, '/seed/velvet-scroll-hero.svg', true, 10
),
(
  'monolith-studio',
  'Monolith Studio',
  'A complete five-page agency site with oversized type, pinned case studies and smooth page transitions.',
  'Monolith is a full template for a design or development studio: home, work, case study, about and contact. Case studies pin while their images scrub through, project cards tilt toward the cursor, and every route change is a choreographed curtain transition.

Built mobile-first with real content structure, so you replace copy and images instead of fighting layout.',
  'template', 'premium', 'dark',
  array['agency', 'portfolio', 'page-transitions', 'pinned-scroll'],
  array['Claude Code', 'Cursor'],
  2900, '/seed/monolith-studio.svg', true, 20
),
(
  'orbit-product-scene',
  'Orbit Product Scene',
  'A 3D product that orbits, explodes into parts and reassembles as the visitor scrolls through its features.',
  'A React Three Fiber scene for hardware, apps or anything with a hero object. The camera follows a scroll-scrubbed path, feature callouts pin beside the model, and an "exploded view" separates components with soft shadows and studio lighting.

Includes a primitive placeholder model so it works before you have a GLB, plus instructions for swapping in your own.',
  '3d', 'premium', 'dark',
  array['three.js', 'react-three-fiber', 'product', 'scroll'],
  array['Claude Code', 'Cursor'],
  2900, '/seed/orbit-product-scene.svg', true, 30
),
(
  'kinetic-type-marquee',
  'Kinetic Type Marquee',
  'Velocity-reactive marquees and split-letter headlines that stretch, skew and settle with your scroll speed.',
  'A motion kit for typography-led sites: infinite marquees whose speed and skew follow scroll velocity, headlines that split into letters and spring into place, and a magnetic cursor label. Everything is accessible text, never images.',
  'motion', 'premium', 'light',
  array['typography', 'marquee', 'framer-motion', 'velocity'],
  array['Claude Code', 'Cursor'],
  2900, '/seed/kinetic-type-marquee.svg', true, 40
),
(
  'paper-atelier',
  'Paper Atelier',
  'A warm, editorial portfolio template with paper textures, image reveals and a magazine-style reading layout.',
  'Paper Atelier feels printed: off-white stock, serif display type, clip-path image reveals and a horizontally scrolling index of work. Designed for photographers, illustrators and writers who want calm luxury instead of neon.',
  'template', 'premium', 'light',
  array['editorial', 'portfolio', 'image-reveal', 'horizontal-scroll'],
  array['Claude Code', 'Cursor'],
  2900, '/seed/paper-atelier.svg', true, 50
),
(
  'depth-parallax-gallery',
  'Depth Parallax Gallery',
  'A layered image gallery with true depth: cards float on separate planes and drift with the pointer and scroll.',
  'A gallery section where every image lives on its own z-plane. Pointer movement tilts the whole stack, scroll pulls layers apart at different speeds, and clicking a card expands it into a full-screen lightbox with a shared-layout transition.',
  'section', 'premium', 'dark',
  array['gallery', 'parallax', 'lightbox', 'layout-animation'],
  array['Claude Code', 'Cursor'],
  2900, '/seed/depth-parallax-gallery.svg', true, 60
)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- Prompt bodies (secret)
-- ---------------------------------------------------------------------
insert into prompt_contents (prompt_id, body)
select p.id, b.body
from (values
('velvet-scroll-hero', $prompt$You are a senior creative developer. Build a scroll-driven hero section called "Velvet" for my existing Next.js (App Router, TypeScript, Tailwind) project.

## Goal
A full-viewport hero whose background is a living, velvet-like gradient rendered by a WebGL fragment shader. As the user scrolls through the hero, the gradient distorts, zooms and darkens, while the headline reveals word by word and the content gently lifts away.

## Visual direction
- Palette: deep wine (#3B0A16), burgundy (#9B2741), warm rose (#E5899B), near-black (#0B0A0B). Expose these as uniforms so I can change them.
- Movement: slow, liquid, luxurious. Nothing should feel bouncy or "techy".
- Typography: very large serif display headline (clamp from 3.25rem to 8.5rem), tight leading (0.92), slight negative tracking. A short sans-serif subline and two buttons.

## Technical requirements
1. Create `components/velvet-hero/VelvetHero.tsx` (client component) and `components/velvet-hero/shader.ts`.
2. Use raw WebGL (no three.js) with a single full-screen triangle. The fragment shader uses layered simplex noise / domain warping to blend the four colours, with a subtle film-grain.
3. Uniforms: `uTime`, `uScroll` (0 → 1 across the hero), `uResolution`, `uPointer` (smoothed, -1 → 1), `uColors[4]`.
4. Scroll: compute progress with an IntersectionObserver + a passive scroll listener (or framer-motion `useScroll` with `target` and `offset: ["start start", "end start"]`). Map progress to: shader zoom 1 → 1.6, distortion 0.2 → 0.9, overall brightness 1 → 0.55.
5. Make the section 180vh tall with a `position: sticky` inner viewport so the effect plays out while pinned.
6. Headline: split into words (keep them as real text for screen readers; wrap each in a span with `aria-hidden` duplicates avoided — use one accessible heading). Reveal each word with a 60ms stagger: from `y: 110%`, `opacity: 0` to `0`, using a clip mask (overflow hidden on the line).
7. Performance:
   - Render at `devicePixelRatio` capped at 1.5; lower to 1 on screens < 768px.
   - Pause the animation loop when the canvas is off-screen (IntersectionObserver) or the tab is hidden (`visibilitychange`).
   - Target 60fps on a mid-range Android phone; no layout thrashing in the scroll handler.
8. Fallbacks:
   - If `prefers-reduced-motion: reduce`, do not start WebGL; render a static CSS radial-gradient composition with the same palette and show the headline without animation.
   - If WebGL is unavailable or the context is lost, fall back to the same static gradient.
9. Accessibility: the canvas is `aria-hidden`; text contrast against the darkest gradient area must be at least 4.5:1; buttons are real links with visible focus states.
10. Clean up all GL resources, observers and listeners on unmount.

## Deliverables
- The two files above, plus a usage example in `app/page.tsx`.
- Props: `headline`, `subline`, `primaryCta {label, href}`, `secondaryCta {label, href}`, optional `colors`.
- A short comment block at the top of the shader explaining each uniform.

After building, run the dev server, check there are no console errors, and confirm the reduced-motion fallback works by toggling the media query in DevTools.$prompt$),
('monolith-studio', $prompt$You are an award-winning creative developer and art director. Build "Monolith", a complete five-page website for a design studio, in a fresh Next.js (App Router, TypeScript) project with Tailwind CSS and framer-motion.

## Pages
1. Home — oversized studio name, a looping showreel strip, selected work, services, a client marquee and a contact CTA.
2. Work — filterable grid of projects (Brand, Digital, Motion).
3. Case study (`/work/[slug]`) — pinned title, scroll-scrubbed image sequence, results stats, next-project teaser.
4. About — manifesto in large type, team grid with hover portraits, awards list.
5. Contact — a split layout with a short form and studio details.

## Art direction
- Monochrome base (#0A0A0A / #F2F0EC) with one accent colour I can set in a single CSS variable.
- Display type: a condensed grotesk at extreme sizes (up to 18vw). Body: a neutral sans.
- Generous negative space, 12-column grid, hairline dividers, numbered sections (01, 02, 03).

## Signature interactions
- **Curtain page transitions:** on route change, a solid panel wipes up, the new page fades in beneath, then the panel exits upward. Use `AnimatePresence` in a template component. Keep the total under 900ms.
- **Pinned case-study scroll:** the case title pins on the left while images on the right scrub through with parallax at 0.85× speed.
- **Tilt cards:** project cards tilt up to 6° toward the cursor using spring physics; disabled on touch devices.
- **Magnetic buttons:** primary buttons pull toward the cursor within 60px.
- **Text reveals:** section titles reveal line by line from a clipped mask as they enter the viewport.
- **Custom cursor:** a small dot that grows into a "View" label over project cards (hidden on touch and for reduced motion).

## Content structure
Create `content/projects.ts` with 6 example projects (title, client, year, discipline, cover image, gallery, summary, results). Use placeholder images from a local `/public/placeholder` folder generated as simple SVGs — do not hotlink external images.

## Quality bar
- Mobile-first from 375px. On mobile, replace pinning with simple stacked reveals.
- `prefers-reduced-motion`: disable transitions, tilt, cursor and parallax; keep instant navigation.
- Lighthouse mobile performance ≥ 90; use `next/image`, `next/font`, and lazy-load below-the-fold media.
- Semantic HTML, one h1 per page, visible focus states, keyboard-operable filters.

## Deliverables
A running project with all five pages, shared layout (header with animated menu, footer), the content file, and a README explaining how to change the accent colour, fonts and projects.$prompt$),
('orbit-product-scene', $prompt$You are a senior WebGL engineer and product designer. Build an "Orbit" scroll-driven 3D product showcase section for my Next.js (App Router, TypeScript, Tailwind) site using @react-three/fiber, @react-three/drei and framer-motion.

## Experience
As the user scrolls through a 400vh section, a product floats in a soft studio environment:
1. **Intro (0–20%)** — product rotates slowly at center; headline and price fade in.
2. **Orbit (20–50%)** — camera travels along a smooth curve around the product; three feature callouts pin alongside, each with a thin leader line pointing at the relevant part.
3. **Exploded view (50–75%)** — the product's parts separate along their local axes, with labels for each part.
4. **Reassemble & CTA (75–100%)** — parts snap back with a soft spring, the camera returns to the front, and a "Buy now" panel slides in.

## Implementation
- `components/orbit/OrbitSection.tsx` (client): sticky canvas container, scroll progress via framer-motion `useScroll`.
- `components/orbit/Scene.tsx`: lighting (key, rim, soft ambient), `ContactShadows`, `Environment` with a "studio" preset, a subtle floor reflection.
- `components/orbit/Product.tsx`: if `modelUrl` is provided, load a GLB with `useGLTF` and expose named parts; otherwise build a placeholder from primitives (rounded box body, cylinder lens, torus ring) so the section works immediately.
- Camera path: a `CatmullRomCurve3` sampled by scroll progress; damp camera position and look-at each frame (`maath/easing.damp3`).
- Callouts are HTML (drei `Html`) so text is crisp, selectable and accessible.

## Performance
- `dpr={[1, 1.75]}`, `frameloop="demand"` and invalidate only when scroll or pointer changes.
- Pause rendering when the section is off-screen.
- Use draco-compressed GLB if a model is provided; preload it.
- Keep the initial JS for this section lazy: dynamically import the canvas with `ssr: false` and show a static poster image until it is ready.

## Fallbacks & accessibility
- `prefers-reduced-motion`: show the poster image plus a static list of features; no WebGL.
- No WebGL support: same fallback.
- The canvas is `aria-hidden`; all feature content also exists as real text in the DOM.

## Deliverables
The components above, a `features` prop (title, body, anchor point), a `modelUrl` prop, an example usage, and a short guide on exporting a product model from Blender with named parts.$prompt$),
('kinetic-type-marquee', $prompt$You are a motion designer who writes production React. Build a "Kinetic Type" motion kit for my Next.js (App Router, TypeScript, Tailwind) site using framer-motion. Light theme: ink #141110 on paper #F4F0E8, accent #9B2741.

## Components
1. `<VelocityMarquee text speed direction />`
   - Infinite horizontal marquee of large display text with a separator glyph.
   - Base speed set by prop; scroll velocity (framer-motion `useVelocity` on `scrollY`, smoothed with `useSpring`) adds speed and flips direction when scrolling up.
   - Skew the track by up to ±8° proportionally to velocity, easing back to 0 when scrolling stops.
   - Seamless loop: duplicate content and wrap the x offset with a modulo helper.
2. `<SplitHeadline as="h2">`
   - Splits text into lines → words → letters, keeping one accessible text node via `aria-label` on the heading and `aria-hidden` on the visual spans.
   - On entering the viewport, letters spring up from below a clipped line with a 15ms stagger.
3. `<StretchWord>`
   - A single word whose `scaleY` stretches up to 1.4 with scroll velocity and settles back with a spring.
4. `<MagneticLabel>`
   - A small pill that follows the cursor within its parent and shows a label (e.g. "Scroll"), springy and lagging slightly.

## Demo page
Create `app/kinetic/page.tsx` that stacks: a hero SplitHeadline, two VelocityMarquees running in opposite directions, a paragraph section, a StretchWord moment, and a footer marquee.

## Requirements
- All text stays real, selectable text; nothing is rendered to canvas or images.
- `prefers-reduced-motion`: marquees stop (show static text), no skew or stretch, headlines appear instantly.
- Only `transform` and `opacity` are animated. No layout shifts (CLS = 0).
- Works from 375px: marquee font scales with `clamp()`.
- Export everything from `components/kinetic/index.ts` with JSDoc for each prop.$prompt$),
('paper-atelier', $prompt$You are an editorial designer and front-end engineer. Build "Paper Atelier", a portfolio template for a photographer or illustrator, in a fresh Next.js (App Router, TypeScript) project with Tailwind CSS and framer-motion.

## Mood
Calm, printed, luxurious. Off-white paper (#F3EEE6) with a subtle SVG noise texture, warm ink (#1C1714), a single muted accent (#7A1E33). A high-contrast serif for display, a humanist sans for body, small caps for labels.

## Pages
- **Index** — a magazine cover: issue number, large serif title, a cover image with a slow clip-path reveal, and an "In this issue" list.
- **Work** — a horizontally scrolling strip of series (vertical scroll drives horizontal movement on desktop; native vertical list on mobile).
- **Series** (`/work/[slug]`) — a reading layout: drop caps, pull quotes, full-bleed images, captions in the margin, and an image lightbox.
- **About** and **Contact** — simple editorial pages.

## Interactions
- Image reveals: `clip-path: inset()` from bottom to top as images enter the viewport, with a 1.04 → 1 scale on the image inside.
- Page transitions: a paper-coloured sheet slides across the page with a slight shadow, like turning a page.
- Hover: images in the Work strip desaturate others and lift the hovered one.
- Reading progress: a thin accent line at the top of Series pages.

## Content
`content/series.ts` with 4 example series (title, year, location, cover, images with captions, essay in Markdown). Generate local placeholder SVG images; no external hotlinks.

## Quality
- Mobile-first; horizontal scroll becomes a vertical list under 768px.
- Reduced motion: no transitions or reveals, everything visible immediately.
- `next/image` with correct `sizes`; lazy-load everything below the fold.
- Semantic article markup, alt text fields in the content file, AA contrast.

Deliver the project, the content file, and a README on swapping fonts and colours.$prompt$),
('depth-parallax-gallery', $prompt$You are a senior interaction developer. Build a "Depth" parallax gallery section for my Next.js (App Router, TypeScript, Tailwind) site with framer-motion.

## Experience
- 9–12 image cards are scattered across a tall section (200vh) on 3 depth planes (near, mid, far).
- Scroll moves each plane at a different speed (near 1.4×, mid 1×, far 0.6×) and near cards are slightly larger and sharper; far cards are smaller with a gentle blur (max 2px) and lower contrast.
- Pointer movement tilts the whole stage in 3D (`perspective: 1200px`, up to 5° on each axis) with spring smoothing.
- Clicking a card opens it full-screen using a shared `layoutId` transition; the lightbox has the caption, next/previous buttons, Escape to close and focus trapping.

## Implementation
- `components/depth/DepthGallery.tsx` (client) with an `items` prop: `{ src, alt, caption, plane: 'near'|'mid'|'far', x: number, y: number }` where x/y are percentages.
- Use `useScroll({ target, offset: ['start end', 'end start'] })` and `useTransform` per plane.
- Use `next/image` with explicit `sizes`; only the lightbox loads the large version.
- Keyboard: cards are buttons; arrow keys navigate inside the lightbox.

## Requirements
- Mobile (< 768px): turn into a two-column masonry with a light single-plane parallax; no tilt.
- Reduced motion: static grid layout, lightbox opens without animation.
- Only transform/opacity/filter animated; target 60fps.
- Provide example data with locally generated placeholder images.

Deliver the component, an example page and a short README on tuning plane speeds.$prompt$)
) as b(slug, body)
join prompts p on p.slug = b.slug
on conflict (prompt_id) do nothing;
