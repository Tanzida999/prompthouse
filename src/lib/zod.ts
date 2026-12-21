import { z } from "zod";

/**
 * zod for modules that also run in the browser. Without `jitless`, zod v4
 * probes `Function("")` to compile validators, which our CSP (no
 * 'unsafe-eval') blocks and reports as a violation on every page load.
 * Parsing still works either way; this just skips the probe.
 */
z.config({ jitless: true });

export { z };
