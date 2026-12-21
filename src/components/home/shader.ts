/**
 * "Velvet" hero shader — domain-warped fbm noise blended through a
 * four-colour palette.
 *   uRes      canvas size in px
 *   uTime     seconds since start (animation clock)
 *   uScroll   0 → 1 progress through the hero (zoom, warp, darken)
 *   uPointer  smoothed pointer, -1 → 1 (subtle parallax)
 *   uBase     page background colour (edges fade into it)
 *   uC1..uC3  palette: deep, accent, highlight
 */
export const vertexShader = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const fragmentShader = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform float uScroll;
uniform vec2 uPointer;
uniform vec3 uBase;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  p *= mix(1.3, 2.4, uScroll);
  p += uPointer * 0.08;

  float t = uTime * 0.05;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.5 * q + vec2(1.7, 9.2) + t * 0.7),
                fbm(p + 3.5 * q + vec2(8.3, 2.8) - t * 0.5));
  float f = fbm(p + (2.2 + uScroll * 2.5) * r);

  vec3 col = mix(uBase, uC1, smoothstep(0.15, 0.75, f));
  col = mix(col, uC2, smoothstep(0.45, 0.95, length(q)) * 0.85);
  col = mix(col, uC3, smoothstep(0.6, 1.0, r.x) * 0.5);

  // Weight the light toward the upper right so text (lower left) stays legible.
  float glow = smoothstep(1.25, 0.0, length((uv - vec2(0.78, 0.7)) * vec2(1.0, 1.25)));
  col = mix(uBase, col, clamp(glow + 0.12, 0.0, 1.0));
  col = mix(col, uBase, uScroll * 0.6);

  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.03; // film grain
  gl_FragColor = vec4(col, 1.0);
}
`;
