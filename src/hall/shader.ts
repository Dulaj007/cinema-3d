import type { Layout } from "./layout";

const f = (n: number) => n.toFixed(4);

export const VERTEX = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 surface;
/** Where the seat or person stands, and its state: whole number plus a random fraction. */
layout(location=3) in vec4 place;
uniform mat4 view;
uniform float people;
out vec3 P;
out vec3 N;
flat out float material;
out float extra;
flat out float who;
void main() {
  vec3 p = position;
  float chance = fract(place.w);
  if (people > .5) {
    // Nobody looks the same: height, posture and hair differ.
    p.y *= .95 + .1 * chance;
    p.x = p.x * (.94 + .12 * fract(chance * 7.)) + (fract(chance * 13.) - .5) * .05 * p.y;
    if (surface.x > 16.5 && surface.x < 17.5 && fract(chance * 5.) > .5 && surface.y > .5) {
      // long hair
      float fall = smoothstep(1.2, 1.1, p.y);
      p.y -= fall * (.1 + .12 * fract(chance * 11.));
      p.xz *= vec2(1. + .12 * fall, 1.);
    }
  }
  P = p + place.xyz;
  N = normal;
  material = surface.x;
  extra = surface.y;
  who = place.w;
  gl_Position = view * vec4(P, 1.);
}`;

/** The light in a hall. Sizes of the hall are written into it as numbers, which costs nothing. */
export const fragment = ({ plan, screen, room, rows }: Layout) => {
  const seats = rows.filter((row) => row.kind === "seat");
  const first = seats[0]?.z ?? 0;
  const pitch = plan.model === "built" ? plan.pitch : 1.053;
  /** 1 in an aisle, where no seat throws a shadow. */
  const aisle = room.aisles
    .map(
      ([from, to]) =>
        `smoothstep(${f(from - 0.2)}, ${f(from)}, P.x) * (1. - smoothstep(${f(to)}, ${f(to + 0.28)}, P.x))`,
    )
    .join(" + ");
  return `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D film;
uniform vec3 eye;
/** 0: the film is on. 1: the lights are on, as in the breaks. */
uniform float house;
/** How bright the picture is, so that dark films light the hall too. */
uniform float power;
in vec3 P;
in vec3 N;
flat in float material;
in float extra;
flat in float who;
out vec4 color;

const vec2 HALF = vec2(${f(screen.width / 2)}, ${f(screen.height / 2)});
const float MIDDLE = ${f(screen.bottom + screen.height / 2)};
const vec3 LENS = vec3(0., ${f(room.ceiling - 1.39)}, ${f(room.back - 0.2)});
/** The film lights the hall from a flat picture between the middle and the edges of the curved one. */
const float FLAT = ${f(screen.curve / 2)};

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), w = fract(p);
  w = w * w * (3. - 2. * w);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), w.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), w.x), w.y);
}
vec2 onScreen(vec2 xy) { return vec2(xy.x, xy.y - MIDDLE) / HALF * .5 + .5; }

/** Light of the whole screen that reaches a surface (irradiance of a rectangle). */
vec3 edge(vec3 a, vec3 b) {
  float c = clamp(dot(a, b), -.9999, .9999);
  float angle = acos(c);
  return cross(a, b) * (angle / sqrt(1. - c * c));
}
vec3 filmLight(vec3 p, vec3 n) {
  vec3 a = normalize(vec3(-HALF.x, MIDDLE - HALF.y, -FLAT) - p), b = normalize(vec3(HALF.x, MIDDLE - HALF.y, -FLAT) - p);
  vec3 c = normalize(vec3(HALF.x, MIDDLE + HALF.y, -FLAT) - p), d = normalize(vec3(-HALF.x, MIDDLE + HALF.y, -FLAT) - p);
  vec3 sum = (edge(a, b) + edge(b, c) + edge(c, d) + edge(d, a)) / 6.2832;
  sum *= sign(p.z + FLAT);
  float size = length(sum);
  float light = max(0., (size * size + dot(sum, n)) / (size + 1.));
  vec2 uv = clamp(onScreen(p.xy), .14, .86);
  return textureLod(film, uv, 6. + clamp(p.z * .16, 0., 2.6)).rgb * light * power;
}

/** What a shiny surface mirrors of the screen. */
vec3 mirror(vec3 p, vec3 r, float blur) {
  if (r.z > -.02) return vec3(0);
  float t = (p.z + FLAT) / -r.z;
  vec2 uv = onScreen(p.xy + r.xy * t);
  vec2 soft = vec2(.02 + blur * .035);
  vec2 inside = smoothstep(-soft, soft, uv) * smoothstep(-soft, soft, 1. - uv);
  return textureLod(film, clamp(uv, .02, .98), 1.5 + blur).rgb * inside.x * inside.y * power;
}

/** The beam of the projector in the mist: samples along the way of the eye. */
vec3 beam(vec3 dir, float far, float grain) {
  vec3 sum = vec3(0);
  float reach = min(far, ${f(room.back - 0.4)});
  const int STEPS = 10;
  for (int i = 0; i < STEPS; i++) {
    vec3 p = eye + dir * reach * (float(i) + grain) / float(STEPS);
    float k = (LENS.z - p.z) / LENS.z;
    if (k <= .03 || k > 1.) continue;
    vec2 uv = onScreen(LENS.xy + (p.xy - LENS.xy) / k);
    vec2 inside = smoothstep(0., .06, uv) * smoothstep(0., .06, 1. - uv);
    float mist = .55 + .9 * noise(p.xz * 1.1 + p.y * .7);
    sum += textureLod(film, uv, 4.).rgb * inside.x * inside.y * mist / (k * k * 1.3 + .12);
  }
  return sum * reach / float(STEPS) * power * .0021;
}

/** Brightness, softened where a pattern is finer than a pixel. */
float lines(vec2 uv, float width) {
  vec2 fine = fwidth(uv);
  vec2 g = abs(fract(uv - .5) - .5);
  vec2 l = 1. - smoothstep(vec2(width), width + fine, g);
  return max(l.x, l.y) * clamp(1.4 - 2.2 * max(fine.x, fine.y), 0., 1.);
}

void main() {
  int m = int(material + .5);
  vec3 toEye = eye - P;
  float far = length(toEye);
  vec3 dir = -toEye / far;
  vec3 n = normalize(N);
  if (dot(n, dir) > 0.) n = -n;
  float grain = hash(gl_FragCoord.xy * .131);

  vec3 c = vec3(0);
  if (m == 20) {
    vec2 uv = onScreen(P.xy);
    c = texture(film, uv).rgb * mix(1.15, .8, house);
    vec2 v = uv - .5;
    c *= 1. - .35 * dot(v, v);
  } else {
    vec3 albedo = vec3(.02);
    vec3 own = vec3(0);
    float shine = 0., blur = 3., shade = 1.;
    float s = sign(P.x);
    if (m == 0) {
      albedo = vec3(.115, .19, .25) * (.92 + .16 * noise(P.yz * vec2(1.3, 2.7) + P.x));
      shade = 1. - .45 * exp(-(${f(room.ceiling)} - P.y) * 5.);
    } else if (m == 1) {
      float holes = lines(P.zy * 16., .2);
      albedo = vec3(.011, .012, .016) * (1. + .8 * holes) * (.85 + .3 * noise(P.zy * .8));
    } else if (m == 2) {
      albedo = vec3(.62, .03, .02);
    } else if (m == 3) {
      vec2 tile = P.xz / .6096;
      albedo = vec3(.17, .22, .27) * (.86 + .18 * hash(floor(tile + .5) + 3.)) * (.94 + .12 * noise(P.xz * 9.));
      albedo *= 1. - .24 * lines(tile, .016);
      n.xz += (noise(P.xz * 1.6) - .5) * .05;
    } else if (m == 4) {
      float worn = noise(P.xz * 2.1) * .6 + noise(P.xz * 23.) * .4;
      albedo = vec3(.145, .022, .036) * (.65 + .6 * worn);
      if (extra > .5) albedo *= .55;
      // It is dark under the seats, and on the way to the next step.
      if (P.z > ${f(first - 0.89)} && P.z < ${f((seats.at(-1)?.z ?? 0) + 0.186)}) {
        float row = fract((P.z - ${f(first - 0.54)}) / ${f(pitch)});
        float aisle = min(1., ${aisle || "0."});
        shade = mix(1. - .78 * smoothstep(.0, .25, row) * (1. - smoothstep(.5, .8, row)), 1., aisle);
      }
      shine = .025; blur = 5.5;
    } else if (m == 5) {
      albedo = vec3(.006);
      shine = .015;
    } else if (m == 6) {
      albedo = vec3(.04, .031, .03) * (.8 + .4 * noise(P.xy * vec2(3., 1.4) + P.z * 2.));
      shine = .045; blur = 4.5;
    } else if (m == 7) {
      albedo = vec3(.012);
      if (extra > .5 && abs(N.z) > .5) albedo *= .5 + lines(P.xy * 60., .2);
      shine = .05;
    } else if (m == 8) {
      own = mix(vec3(.35, .012, .008), vec3(5., .55, .3), house);
    } else if (m == 9) {
      own = extra > .7 ? mix(vec3(.12, .08, .04), vec3(6., 4.4, 2.6), house) : vec3(1.6, 1.7, 1.9) * power * .35;
    } else if (m == 10) {
      albedo = vec3(.6) * (1. - .7 * lines(P.yy * 9., .1) * step(P.y, 3.12));
    } else if (m == 11) {
      albedo = vec3(.1, .018, .012) * (.7 + .6 * noise(P.xy * vec2(26., 2.)));
      shine = .06;
    } else if (m == 12) {
      albedo = vec3(.34, .2, .06);
      shine = .5; blur = 4.;
    } else if (m == 13) {
      albedo = vec3(.085, .1, .12);
      shine = .03; blur = 4.6;
    } else if (m == 14) {
      // Plum cover above, red shell below, with a seam between them.
      float cover = smoothstep(.5, .53, extra);
      albedo = mix(vec3(.3, .012, .014), vec3(.2, .012, .07), cover);
      albedo *= .88 + .24 * noise(P.xy * 60. + P.z * 40.);
      albedo *= 1. - .5 * (1. - smoothstep(.0, .012, abs(extra - .515)));
      shade = .3 + .7 * smoothstep(.1, .75, extra);
      shine = mix(.035, .022, cover); blur = mix(4.4, 5.2, cover);
      if (who >= 2.) own = vec3(1., .3, .06) * (.12 + .3 * pow(1. - abs(dot(n, dir)), 2.));
    } else if (m == 16) {
      float t = fract(who * 17.);
      albedo = t < .3 ? vec3(.03, .035, .05) : t < .5 ? vec3(.16, .15, .14) : t < .65 ? vec3(.12, .02, .025) : t < .8 ? vec3(.02, .05, .09) : vec3(.05, .055, .03);
      shine = .015;
      shade = .8;
    } else if (m == 17) {
      albedo = vec3(.009, .0075, .007) * (.6 + .8 * noise(vec2(atan(N.x, N.z) * 14., P.y * 5.) + who * 90.));
      n.xz += (noise(vec2(atan(N.x, N.z) * 22., P.y * 9.) + who * 50.) - .5) * .5;
      n = normalize(n);
      shine = .02; blur = 6.;
    } else if (m == 18) {
      albedo = mix(vec3(.07, .034, .02), vec3(.17, .09, .055), fract(who * 29.));
      shine = .015; blur = 6.;
    }

    vec3 light = filmLight(P, n) * 3.2;
    // A little light that has been everywhere in the hall already.
    vec3 all = textureLod(film, vec2(.5), 9.).rgb * power;
    light += all * (.02 + .012 * n.y) + vec3(.0011, .0014, .0022);

    // Red tubes on the ledges.
    float red = mix(.05, 1., house);
    for (int i = 0; i < 2; i++) {
      float side = i == 0 ? -1. : 1.;
      vec2 to = vec2(side * ${f(room.wall - 0.17)} - P.x, 3.62 - P.y);
      float d = length(to) + .15;
      light += vec3(1., .05, .03) * red * .1 * max(0., dot(n.xy, to / d) + .1) / d * step(3.4, P.z + 1.);
    }
    if (m == 2 || m == 0) {
      float bay = abs(mod(P.z - 3.8 - 1.52, 3.04) - 1.52);
      bay = 1.52 - bay;
      float along = max(0., bay - .6);
      float up = P.y - 3.56;
      if (P.z > 3.8) light += vec3(1., .12, .07) * red * .16 / (along * along + up * up + .02) * smoothstep(-.05, .03, up);
    }
    // Warm lamps that shine down on the pillars.
    if (m == 0 && extra > .5) {
      float off = abs(mod(P.z - 3.8 + 1.52, 3.04) - 1.52);
      float down = 3.2 - P.y;
      float cone = smoothstep(.09 + down * .16, .02, off) * step(0., down) / (.12 + down * down * 1.4);
      light += vec3(2.2, .95, .4) * cone * mix(.03, 1.1, house);
    }
    light += house * vec3(.15, .2, .31) * (.8 + .2 * n.y) * (m == 3 ? 1.5 : 1.);

    c = albedo * light * shade + own;
    vec3 r = reflect(dir, n);
    float fresnel = shine + (1. - shine) * pow(1. - abs(dot(n, dir)), 5.) * min(1., shine * 9.);
    c += mirror(P, r, blur) * fresnel * shade * (m == 12 ? vec3(1., .75, .35) : vec3(1.)) * .9;
  }

  // Mist in the air, the beam in it, and the glow around a bright picture.
  vec3 mean = textureLod(film, vec2(.5), 9.).rgb * power;
  c = mix(c, mean * .05 + house * vec3(.012, .016, .026), (1. - exp(-far * .035)) * (m == 20 ? .35 : 1.));
  c += beam(dir, far, grain);
  if (m != 20 && dir.z < 0.) {
    vec2 xy = eye.xy + dir.xy * (eye.z / -dir.z);
    vec2 out2 = max(abs(vec2(xy.x, xy.y - MIDDLE)) - HALF, 0.);
    float away = length(out2) / (1. + eye.z * .06);
    c += textureLod(film, clamp(onScreen(xy), .04, .96), 6.).rgb * power * .034 * exp(-away * 1.5);
  }

  c *= mix(1.5, 1.4, house);
  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  c = pow(c, vec3(1. / 2.2));
  color = vec4(c + (grain - .5) / 160., 1.);
}`;
};

export const LABEL_VERTEX = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec2 uv;
uniform mat4 view;
out vec2 at;
out vec3 P;
void main() { at = uv; P = position; gl_Position = view * vec4(position, 1.); }`;

export const LABEL_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D numbers;
uniform float house;
uniform float power;
in vec2 at;
in vec3 P;
out vec4 color;
void main() {
  vec4 t = texture(numbers, at);
  color = vec4(t.rgb * mix(.3, .95, house), t.a * .92);
}`;
