/**
 * Generates a FAKE prompt for locked previews. It only looks like a prompt:
 * it is built from generic phrases and the public title, so blurring it
 * reveals nothing. NEVER pass real prompt text through here.
 */
const lines = [
  "You are a senior creative developer and art director.",
  "## Goal",
  "Build a production-ready, animated section for my existing project.",
  "## Visual direction",
  "- Palette, type scale and spacing defined as design tokens.",
  "- Motion should feel calm, premium and intentional.",
  "## Technical requirements",
  "1. Create the components listed below with typed props.",
  "2. Drive the animation from scroll progress, not timers.",
  "3. Respect prefers-reduced-motion with a static fallback.",
  "4. Pause rendering when the section is off-screen.",
  "5. Keep the layout stable: no shifts while loading.",
  "## Performance",
  "- Target 60fps on a mid-range phone.",
  "- Lazy-load heavy assets below the fold.",
  "## Accessibility",
  "- Real text, visible focus states, AA contrast.",
  "## Deliverables",
  "- Components, an example page and a short README.",
];

export function fakePromptFor(title: string) {
  return [`# ${title}`, "", ...lines, ...lines.slice(3, 12)].join("\n");
}
