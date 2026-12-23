// The eye is not a film: it looks at whoever is there. Everything that stays the same
// wherever it looks (the lids, the light, the reflections) is a rendered picture; the iris is
// drawn on the eyeball here, sixty times a second.

const PICTURES = ['lids', 'blink', 'seen', 'shade', 'iris'];
const SHUT = 6; // pictures of the closing lids, after the open one
const BLINK = 0.3;
const LIMIT = { x: 0.5, up: 0.24, down: 0.3 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const VERTEX = `attribute vec2 at; varying vec2 uv; void main() { uv = at * .5 + .5; gl_Position = vec4(at, 0., 1.); }`;
const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D lids, blink, seen, shade, iris;
uniform vec3 gaze;
uniform float shut;

// The camera and the eyeball of the rendered scene.
const vec3 eye = vec3(0., -2.6, 13.4), ahead = vec3(0., .19188, -.98142), above = vec3(0., .98142, .19188);
const vec3 ball = vec3(0., 0., -1.05);
const float size = 2.05, field = 18. / 76., sheet = 2.6;

vec2 tile(float k, vec2 grid) {
  return vec2((mod(k, grid.x) + uv.x) / grid.x, 1. - (floor(k / grid.x) + 1. - uv.y) / grid.y);
}
vec3 lid(float k) { return k < .5 ? texture2D(lids, uv).rgb : texture2D(blink, tile(k - 1., vec2(3., 2.))).rgb; }

void main() {
  float k = floor(shut), f = shut - k, k2 = min(k + 1., ${SHUT}.);
  vec3 colour = mix(lid(k), lid(k2), f);
  vec2 grid = vec2(4., 2.);
  float open = mix(texture2D(seen, tile(k, grid)).r, texture2D(seen, tile(k2, grid)).r, f);
  float light = mix(texture2D(shade, tile(k, grid)).r, texture2D(shade, tile(k2, grid)).r, f);

  // Where does this pixel hit the eyeball, and which part of the iris has turned there?
  vec2 s = (uv * 2. - 1.) * field * vec2(.8, 1.);
  vec3 ray = normalize(ahead + vec3(s.x, 0., 0.) + above * s.y), o = eye - ball;
  float b = dot(o, ray), h = b * b - dot(o, o) + size * size;
  if (h > 0. && open > .003) {
    vec3 n = (o + ray * (-b - sqrt(h))) / size, v = cross(gaze, vec3(0., 0., 1.));
    vec3 p = n * gaze.z + cross(v, n) + v * dot(v, n) / (1. + gaze.z);
    if (p.z > 0.) {
      vec4 bead = texture2D(iris, p.xy * size / sheet + .5);
      float lamp = 1. - smoothstep(.09, .11, length(p.xy)); // the green one brings its own light
      bead *= 1. - lamp * smoothstep(3., 5., shut); // and does not shine through the lids
      colour = colour * (1. - bead.a * open) + bead.rgb * mix(pow(light, .4545), 1., lamp) * open;
    }
  }
  gl_FragColor = vec4(colour, 1.);
}`;

export function createEye() {
  const canvas = document.createElement('canvas');
  const gaze = { x: 0, y: 0, toX: 0, toY: 0, next: 0, guided: -9 };
  let g, place = {}, loading, frame = 0, last = 0, now = 0, blinkAt = 2.4;

  async function build() {
    g = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!g) throw new Error('no WebGL');
    const pictures = await Promise.all(PICTURES.map(async (name) => {
      const picture = new Image();
      picture.crossOrigin = 'anonymous'; // WebGL needs it where the files come from another address
      picture.src = `eye/${name}.webp`;
      await picture.decode();
      return picture;
    }));
    canvas.width = pictures[0].width;
    canvas.height = pictures[0].height;
    g.viewport(0, 0, canvas.width, canvas.height);

    const program = g.createProgram();
    for (const [type, source] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = g.createShader(type);
      g.shaderSource(shader, source);
      g.compileShader(shader);
      g.attachShader(program, shader);
    }
    g.linkProgram(program);
    if (!g.getProgramParameter(program, g.LINK_STATUS)) throw new Error('the eye does not compile');
    g.useProgram(program);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(g.getAttribLocation(program, 'at'), 2, g.FLOAT, false, 0, 0);

    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    pictures.forEach((picture, i) => {
      g.activeTexture(g.TEXTURE0 + i);
      g.bindTexture(g.TEXTURE_2D, g.createTexture());
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, picture);
      for (const side of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, side, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.uniform1i(g.getUniformLocation(program, PICTURES[i]), i);
    });
    place = { gaze: g.getUniformLocation(program, 'gaze'), shut: g.getUniformLocation(program, 'shut') };
  }

  function draw(time) {
    frame = requestAnimationFrame(draw);
    const dt = clamp((time - last) / 1000, 0, 0.05);
    last = time;
    now += dt;

    const guided = now - gaze.guided < 3;
    if (!guided && now > gaze.next) { // nobody moves, so it looks around by itself
      gaze.next = now + 0.9 + Math.random() * 2;
      gaze.toX = Math.random() * 0.8 - 0.4;
      gaze.toY = Math.random() * 0.34 - 0.18;
    }
    const follow = 1 - Math.exp(-dt * (guided ? 11 : 17));
    gaze.x += (gaze.toX - gaze.x) * follow;
    gaze.y += (gaze.toY - gaze.y) * follow;

    if (now > blinkAt + BLINK) blinkAt = now + 2.6 + Math.random() * 3.4;
    const t = clamp((now - blinkAt) / BLINK, 0, 1), shut = t < 0.4 ? t / 0.4 : (1 - t) / 0.6;

    const x = gaze.x + 0.008 * Math.sin(now * 3.1), y = gaze.y + 0.006 * Math.sin(now * 2.3), size = Math.hypot(x, y, 1);
    g.uniform3f(place.gaze, x / size, y / size, 1 / size);
    g.uniform1f(place.shut, SHUT * shut * shut * (3 - 2 * shut));
    g.drawArrays(g.TRIANGLES, 0, 3);
  }

  const load = () => (loading ||= build());
  return {
    node: canvas,
    load,
    async play() {
      await load();
      cancelAnimationFrame(frame);
      last = performance.now();
      draw(last);
    },
    pause() { cancelAnimationFrame(frame); },
    rewind() { blinkAt = now + 1.6; },
    // Left to right and down to up, from -1 to 1.
    look(x, y) {
      gaze.toX = clamp(x, -1, 1) * LIMIT.x;
      gaze.toY = y > 0 ? Math.min(y, 1) * LIMIT.up : Math.max(y, -1) * LIMIT.down;
      gaze.guided = now;
    },
  };
}
