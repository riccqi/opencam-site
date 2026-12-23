/**
 * A forcefield, as in a video game, that is sucked from the edges of a canvas into a button
 * once per hover: a haze of light, soft arcs of energy and sparks. It is drawn with noise in
 * a shader, so it has no outline and no regular shape, and no two hovers look the same.
 */

/** Each hover takes a random time between these. The first half is the rush to the button,
    the rest a slow fade around it. */
const SHORTEST = 950;
const LONGEST = 1200;
/** How long it takes to fade when the mouse leaves early, and to come back if it returns. */
const RELEASE = 700;
const RETURN = 200;
/** Drawn no wider than this and scaled up, which keeps it smooth on very large screens. */
const MAX_WIDTH = 1600;

/** A rounded box in page pixels, relative to the viewport. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
}

const vertexShader = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const fragmentShader = `
precision highp float;
uniform vec2 size;      // canvas, in its own pixels
uniform vec2 center;    // middle of the button, from the bottom left
uniform vec2 goal;      // half the size of the button
uniform float progress; // 0 to 1
uniform float strength;
uniform float seed;     // picks the noise
uniform vec4 chance;    // four random numbers, 0 to 1, for the character of this hover
uniform vec4 keepOut;   // middle and half size of the box that the field passes behind
uniform float keepOutRadius;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  return 0.55 * noise(p) + 0.3 * noise(p * 2.1 + 7.0) + 0.15 * noise(p * 4.3 + 3.0);
}

// Short streaks with a soft, bright head and a fading tail, in lanes that lead to the button.
float sparks(float angle, float d, float depth, float lanes, float travel, float layer) {
  float x = angle * lanes;
  float lane = floor(x);
  // Every lane has its own speed and starting point.
  float y = depth * 1.7 + travel * mix(0.5, 1.5, hash(vec3(lane, layer, 4.0))) + 10.0 * hash(vec3(lane, layer, 1.0));
  float pick = hash(vec3(lane, floor(y), layer + 2.0));
  float across = abs(fract(x) - 0.5 - 0.6 * (pick - 0.5)) / lanes * 6.2832 * d;
  float along = fract(y);
  float shape = smoothstep(0.0, 0.14, along) * exp(-along * mix(3.0, 14.0, hash(vec3(lane, floor(y), layer + 6.0))));
  // They come in bursts: crowded in some directions, nearly none in others.
  float burst = smoothstep(0.3, 0.7, noise(vec3(cos(angle * 6.2832) * 1.6, sin(angle * 6.2832) * 1.6, layer)));
  float amount = burst * mix(0.45, 0.95, chance.z);
  float bright = mix(0.4, 1.3, hash(vec3(lane, floor(y), layer + 8.0)));
  return exp(-across * across * 40000.0) * shape * bright * step(1.0 - amount, pick);
}

void main() {
  // 1 is the distance from the button to the farther side of the hero.
  float unit = max(center.x, size.x - center.x);
  vec2 p = (gl_FragCoord.xy - center) / unit;
  float d = length(p) + 0.0001;
  // Distance to the button's edges, so that the field closes in on its shape and not on a point.
  float gap = length(max(abs(p) - goal / unit, 0.0));
  float depth = log(d);

  // Strands swirl a little on their way in, one way or the other, and bend by a different
  // amount in each direction.
  float bend = depth * (chance.x - 0.5) * 0.5 + 0.35 * depth * (noise(vec3(p / d * 1.3, seed)) - 0.5);
  vec2 dir = mat2(cos(bend), -sin(bend), sin(bend), cos(bend)) * (p / d);

  // Rushes off the edges, then slows down, and never quite stops while it fades.
  float pull = 1.0 - pow(1.0 - progress, 5.0);
  float front = mix(1.1, 0.0, pull);

  // The front arrives much earlier in some directions than in others.
  float ragged = gap * (1.0 + mix(0.8, 1.7, chance.y) * (fbm(vec3(dir * 1.4, seed + d * 0.8 + progress)) - 0.5));
  float behind = ragged - front;
  // It gets thinner on the way, front and back, so that all of it collapses into the button.
  float reach = mix(0.45, 0.03, pull);
  float tail = mix(0.45, 0.03, pull);
  float field = smoothstep(-reach, reach * 0.5, behind) * exp(-max(behind, 0.0) / tail);

  // Long strands, pulled inwards with the field.
  float strands = fbm(vec3(dir * 4.5, depth * 0.9 + pull * 3.0 + seed));
  float haze = 0.75 * field * mix(0.2, 1.3, smoothstep(0.3, 0.7, strands));

  // Arcs: the soft lines where a noise pattern crosses its middle value. They crackle.
  float crackle = noise(vec3(dir * 3.2, depth * 1.6 + pull * 4.0 + seed)) * 0.75
    + noise(vec3(dir * 9.0, depth * 5.0 + pull * 9.0 - seed)) * 0.25;
  float arcs = pow(1.0 - min(abs(crackle - 0.5) * 5.0, 1.0), 3.0) * field;

  // Sparks run a little ahead of the field and trail behind it.
  float angle = atan(dir.y, dir.x) / 6.2832 + 0.5;
  float near = smoothstep(-reach * 1.8, 0.0, behind) * exp(-max(behind, 0.0) / (1.6 * tail));
  float bits = near * (sparks(angle, d, depth, 46.0, pull * 6.0 + progress, seed)
    + sparks(angle, d, depth, 83.0, pull * 8.0 + progress, seed + 5.0));

  // Most of it ends up behind the button. What is left around the edges fades slowly.
  float fade = smoothstep(0.0, 0.03, progress) * (1.0 - smoothstep(0.35, 1.0, progress));
  float alpha = clamp((haze + mix(0.4, 1.0, chance.w) * arcs + 1.6 * bits) * fade * strength, 0.0, 1.0);
  // Breaks up the banding of a gradient this faint.
  alpha = max(0.0, alpha + (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 128.0 * step(0.004, alpha));

  // Leaves the kept-out box alone, so everything passes behind it.
  vec2 corner = abs(gl_FragCoord.xy - keepOut.xy) - keepOut.zw + keepOutRadius;
  float outside = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - keepOutRadius;
  gl_FragColor = vec4(alpha * smoothstep(-0.5, 1.0, outside));
}
`;

function createField(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false });
  const program = gl?.createProgram();
  if (!gl || !program) return;

  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  // One triangle that covers the canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const size = uniform("size");
  const center = uniform("center");
  const goal = uniform("goal");
  const progress = uniform("progress");
  const strength = uniform("strength");
  const seed = uniform("seed");
  const chance = uniform("chance");
  const keepOut = uniform("keepOut");
  const keepOutRadius = uniform("keepOutRadius");

  return {
    /** Sizes the canvas, aims the field at the target and rolls the dice for a new look. */
    aim(target: Element, box: Box) {
      const area = canvas.getBoundingClientRect();
      const button = target.getBoundingClientRect();
      const scale = Math.min(1, MAX_WIDTH / area.width);
      canvas.width = Math.round(area.width * scale);
      canvas.height = Math.round(area.height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.uniform2f(
        center,
        (button.left + button.width / 2 - area.left) * scale,
        (area.bottom - button.top - button.height / 2) * scale,
      );
      gl.uniform2f(goal, (button.width / 2) * scale, (button.height / 2) * scale);
      gl.uniform4f(
        keepOut,
        (box.left + box.width / 2 - area.left) * scale,
        (area.bottom - box.top - box.height / 2) * scale,
        (box.width / 2) * scale,
        (box.height / 2) * scale,
      );
      gl.uniform1f(keepOutRadius, box.radius * scale);
      gl.uniform1f(seed, Math.random() * 50);
      gl.uniform4f(chance, Math.random(), Math.random(), Math.random(), Math.random());
    },
    draw(at: number, amount: number) {
      gl.uniform1f(progress, at);
      gl.uniform1f(strength, amount);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

interface Options {
  canvas: HTMLCanvasElement;
  button: HTMLElement;
  /** Asked on every hover, since the box moves with the page. */
  getKeepOut: () => Box;
  /** Called after every frame, while the canvas can still be read. */
  onDraw?: (canvas: HTMLCanvasElement) => void;
}

export function setUpForcefield({ canvas, button, getKeepOut, onDraw }: Options) {
  // Nothing to set up on touch screens.
  if (!window.matchMedia("(hover: hover)").matches) return;
  const field = createField(canvas);
  if (!field) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let hovered = false;
  /** How far the current run is, from 0 to 1. At 1 nothing is running. */
  let progress = 1;

  const run = () => {
    field.aim(button, getKeepOut());
    const duration = SHORTEST + Math.random() * (LONGEST - SHORTEST);
    let start: number | undefined;
    let last: number | undefined;
    let presence = 1;
    progress = 0;

    const tick = (now: number) => {
      start ??= now;
      const elapsed = now - (last ?? now);
      last = now;
      progress = Math.min((now - start) / duration, 1);
      presence = hovered ? Math.min(1, presence + elapsed / RETURN) : Math.max(0, presence - elapsed / RELEASE);
      if (presence === 0) progress = 1;
      // Eased at both ends, so the fade has no visible start or stop.
      field.draw(progress, presence * presence * (3 - 2 * presence));
      onDraw?.(canvas);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  };

  button.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    hovered = true;
    // Coming straight back picks up the run that is still fading, instead of cutting it off.
    if (progress > 0.5) run();
  });

  button.addEventListener("pointerleave", () => {
    hovered = false;
  });
}
