import {
  MEASURED,
  eyeOf,
  type Layout,
  type Point,
  type Screen,
  type Seat,
} from "./layout";
import { STRIDE, camera, type Mesh, type Vec } from "./mesh";
import { buildLabels, buildPerson, buildRoom, buildSeat } from "./room";
import { LABEL_FRAGMENT, LABEL_VERTEX, VERTEX, fragment } from "./shader";

export interface HallOptions {
  /** Without one it is the measured hall. */
  layout?: Layout;
  /** Picture on the screen, 2.31 : 1. */
  film: string;
  reducedMotion?: boolean;
  onReady?: () => void;
  /** Too slow, or the graphics card was taken away (a phone in the background, for example). */
  onLost?: () => void;
}

export interface Pose {
  eye: Point;
  yaw: number;
  pitch: number;
  roll?: number;
  /** Horizontal field of view in degrees. */
  fov?: number;
}

export interface Hall {
  /** Sit down in a seat and look at the screen. */
  sit(seat: Seat, how?: "glide" | "now"): void;
  /** Stand anywhere. */
  pose(pose: Pose, how?: "glide" | "now"): void;
  /** Turn the head, in radians. */
  turn(yaw: number, pitch: number): void;
  /** Look at the screen again. */
  center(): void;
  seats(taken: ReadonlySet<string>, yours: ReadonlySet<string>): void;
  film(url: string): void;
  lights(on: boolean, how?: "glide" | "now"): void;
  destroy(): void;
}

const FOV = 84;
const MAX_PITCH = 1.1;
/** Pixels of the picture for one pixel of the page, at least. */
const MIN_DENSITY = 0.8;
/** Milliseconds for one picture. Slower than this, looking around is no fun. */
const TOO_SLOW = 60;

/**
 * Draws the hall into a canvas. Resolves to null without WebGL 2 or a graphics card.
 * The work comes in small pieces, so that taps on the page are answered in between.
 */
export async function createHall(
  canvas: HTMLCanvasElement,
  options: HallOptions,
): Promise<Hall | null> {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
    powerPreference: "default",
    // Without a graphics card every picture takes seconds. The photograph is better then.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const layout = options.layout ?? MEASURED;
  const { seats, screen } = layout;

  // The graphics card translates the programs and the picture arrives while the walls go up.
  const programs = [
    compile(gl, VERTEX, fragment(layout)),
    compile(gl, LABEL_VERTEX, LABEL_FRAGMENT),
  ];
  new Image().src = options.film;
  await pause();
  const walls = upload(gl, buildRoom(layout));
  await pause();
  const chairs = upload(gl, buildSeat(), true);
  await pause();
  const people = upload(gl, buildPerson(), true);
  await pause();
  const labels = uploadLabels(gl, layout);
  const [room, text] = [await link(gl, programs[0]), await link(gl, programs[1])];
  if (!room || !text) return null;

  const picture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, picture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.SRGB8_ALPHA8,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([90, 90, 105, 255]),
  );
  let power = 1;

  const at = {
    eye: [0, 1.5, 12] as Vec,
    yaw: 0,
    pitch: 0.12,
    roll: 0,
    fov: FOV,
    house: 0,
  };
  let from = { ...at };
  let to = { ...at };
  let started = 0;
  let duration = 0;
  let frame = 0;
  let alive = true;
  let density = Math.min(window.devicePixelRatio || 1, 2);
  let shown = false;
  const slow: number[] = [];
  let before = 0;

  function draw(now: number) {
    frame = 0;
    if (!alive) return;
    const moving = duration > 0;
    if (moving) {
      const t = Math.min(1, (now - started) / duration);
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const mix = (a: number, b: number) => a + (b - a) * e;
      at.eye = from.eye.map((v, i) => mix(v, to.eye[i])) as Vec;
      // Rise a little on a long way, so nobody flies through a row of heads.
      at.eye[1] +=
        Math.sin(e * Math.PI) *
        Math.min(
          1.1,
          Math.hypot(to.eye[0] - from.eye[0], to.eye[2] - from.eye[2]) * 0.12,
        );
      for (const key of ["yaw", "pitch", "roll", "fov", "house"] as const)
        at[key] = mix(from[key], to[key]);
      if (t === 1) duration = 0;
      adapt(now);
    } else before = 0;

    const width = Math.max(1, Math.round(canvas.clientWidth * density));
    const height = Math.max(1, Math.round(canvas.clientHeight * density));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl!.viewport(0, 0, width, height);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.disable(gl!.BLEND);
    gl!.depthMask(true);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    const aspect = width / height;
    // On a tall picture the height decides, or the ceiling would fill half of it.
    const fovY = Math.min(
      2 * Math.atan(Math.tan((at.fov * Math.PI) / 360) / aspect),
      1.25,
    );
    const view = camera(at.eye, at.yaw, at.pitch, at.roll, fovY, aspect);

    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, picture);
    gl!.useProgram(room!.program);
    gl!.uniformMatrix4fv(room!.at("view"), false, view);
    gl!.uniform3fv(room!.at("eye"), at.eye);
    gl!.uniform1f(room!.at("house"), at.house);
    gl!.uniform1f(room!.at("power"), power);
    gl!.uniform1f(room!.at("people"), 0);
    chairs.draw();
    gl!.uniform1f(room!.at("people"), 1);
    people.draw();
    gl!.uniform1f(room!.at("people"), 0);
    walls.draw();

    gl!.useProgram(text!.program);
    gl!.uniformMatrix4fv(text!.at("view"), false, view);
    gl!.uniform1f(text!.at("house"), at.house);
    gl!.bindTexture(gl!.TEXTURE_2D, labels.texture);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA);
    gl!.depthMask(false);
    labels.draw();
    if (duration > 0) ask();
  }

  /** Fewer pixels when a device cannot keep up while the camera moves. */
  function adapt(now: number) {
    if (before) slow.push(now - before);
    before = now;
    if (slow.length < 12) return;
    const middle = slow.sort((a, b) => a - b)[6];
    slow.length = 0;
    if (middle > 30) density = Math.max(MIN_DENSITY, density * 0.75);
  }

  /** Finds the resolution that this device can draw. False if there is none. */
  function fastEnough() {
    const time = () => {
      const start = performance.now();
      draw(start);
      // Reading one pixel back waits until the whole picture is done.
      gl!.readPixels(0, 0, 1, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, new Uint8Array(4));
      return performance.now() - start;
    };
    const wanted = density;
    density = Math.min(wanted, MIN_DENSITY);
    // The first picture is always slow, because the card prepares everything for it.
    time();
    const needed = time();
    if (needed > TOO_SLOW) return false;
    // Twice the density means four times the pixels.
    density = Math.min(wanted, density * Math.sqrt(TOO_SLOW / needed));
    return true;
  }

  function ask() {
    if (!frame && alive) frame = requestAnimationFrame(draw);
  }

  function go(target: Partial<typeof at>, how: "glide" | "now", ms = 900) {
    from = { ...at, eye: [...at.eye] };
    to = { ...to, ...target };
    if (how === "now" || options.reducedMotion || !shown) {
      Object.assign(at, to, { eye: [...to.eye] });
      duration = 0;
    } else {
      started = performance.now();
      duration = ms;
    }
    ask();
  }

  function load(url: string) {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      if (!alive) return;
      const source = cut(image, screen.width / screen.height);
      gl!.bindTexture(gl!.TEXTURE_2D, picture);
      gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, true);
      gl!.texImage2D(
        gl!.TEXTURE_2D,
        0,
        gl!.SRGB8_ALPHA8,
        gl!.RGBA,
        gl!.UNSIGNED_BYTE,
        source,
      );
      gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false);
      gl!.generateMipmap(gl!.TEXTURE_2D);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      power = powerOf(image);
      if (shown) return draw(performance.now());
      if (!fastEnough()) {
        alive = false;
        return options.onLost?.();
      }
      shown = true;
      options.onReady?.();
    };
    image.src = url;
  }

  const lost = (event: Event) => {
    event.preventDefault();
    alive = false;
    options.onLost?.();
  };
  canvas.addEventListener("webglcontextlost", lost);
  const size = new ResizeObserver(ask);
  size.observe(canvas);
  load(options.film);

  const hall: Hall = {
    sit(seat, how = "glide") {
      hall.pose(poseOf(seat, screen), how);
    },
    pose({ eye, yaw, pitch, roll = 0, fov = FOV }, how = "glide") {
      go(
        { eye: [...eye] as Vec, yaw, pitch, roll, fov },
        how,
        Math.min(1500, 700 + 60 * Math.hypot(eye[0] - at.eye[0], eye[2] - at.eye[2])),
      );
    },
    turn(yaw, pitch) {
      duration = 0;
      at.yaw += yaw;
      at.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, at.pitch + pitch));
      const keep = { eye: to.eye, house: to.house };
      at.eye = [...to.eye];
      at.house = to.house;
      to = { ...to, ...keep, yaw: at.yaw, pitch: at.pitch };
      ask();
    },
    center() {
      const seat = seats.find((s) =>
        eyeOf(s).every((v, i) => Math.abs(v - to.eye[i]) < 1e-3),
      );
      if (seat) hall.sit(seat);
    },
    seats(taken, yours) {
      const all: number[] = [];
      const sold: number[] = [];
      for (const seat of seats) {
        const chance = random(seat.id) * 0.98 + 0.01;
        const state = yours.has(seat.id) ? 2 : taken.has(seat.id) ? 1 : 0;
        const place = [seat.x, seat.y, seat.z, state + chance];
        if (seat.kind === "seat") all.push(...place);
        // Nobody sits in your own seat: that is where the camera is.
        if (state === 1)
          sold.push(
            place[0],
            place[1] - (seat.kind === "box" ? 0.06 : 0),
            place[2] - (seat.kind === "box" ? 0.12 : 0),
            place[3],
          );
      }
      chairs.place(all);
      people.place(sold);
      ask();
    },
    film: load,
    lights(on, how = "glide") {
      go({ house: on ? 1 : 0 }, how, 1400);
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(frame);
      size.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
  hall.seats(new Set(), new Set());
  return hall;
}

/** Where somebody looks who has just sat down: at the screen, but not all the way up. */
export function poseOf(seat: Seat, screen: Screen): Pose {
  const eye = eyeOf(seat);
  const away = eye[2] + screen.curve;
  const middle = (screen.top + screen.bottom) / 2;
  return {
    eye,
    yaw: Math.atan2(-eye[0], away) * 0.92,
    pitch: Math.atan2(middle - eye[1], away) * (seat.box ? 1.3 : 0.86),
  };
}

/** Always the same number between 0 and 1 for the same text. */
export function random(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** The middle of a picture, in the shape of a screen. */
function cut(image: HTMLImageElement, shape: number): TexImageSource {
  const { naturalWidth: w, naturalHeight: h } = image;
  if (Math.abs(w / h / shape - 1) < 0.02) return image;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(Math.min(w, h * shape));
  canvas.height = Math.round(Math.min(h, w / shape));
  canvas
    .getContext("2d")
    ?.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  return canvas;
}

/** Dark pictures light the hall more than they would, or there would be nothing to see. */
function powerOf(image: HTMLImageElement): number {
  const small = document.createElement("canvas");
  small.width = small.height = 8;
  const c = small.getContext("2d", { willReadFrequently: true });
  if (!c) return 1;
  c.drawImage(image, 0, 0, 8, 8);
  const { data } = c.getImageData(0, 0, 8, 8);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4)
    sum +=
      0.21 * (data[i] / 255) ** 2.2 +
      0.72 * (data[i + 1] / 255) ** 2.2 +
      0.07 * (data[i + 2] / 255) ** 2.2;
  return Math.max(0.8, Math.min(5, 0.3 / (sum / 64 + 0.02)));
}

const pause = (ms = 0) => new Promise((done) => setTimeout(done, ms));

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}

async function link(gl: WebGL2RenderingContext, program: WebGLProgram) {
  // Asking for the result too early would make the whole page wait for it.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  while (
    parallel &&
    !gl.isContextLost() &&
    !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)
  )
    await pause(16);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const shaders = gl.getAttachedShaders(program) ?? [];
    if (!gl.isContextLost())
      console.error(
        "The hall cannot be drawn:",
        gl.getProgramInfoLog(program),
        ...shaders.map((s) => gl.getShaderInfoLog(s)),
      );
    return null;
  }
  const known = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
    return known.get(name)!;
  };
  return { program, at };
}

function upload(gl: WebGL2RenderingContext, mesh: Mesh, many = false) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  [
    [0, 3, 0],
    [1, 3, 12],
    [2, 2, 24],
  ].forEach(([index, size, offset]) => {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, STRIDE * 4, offset);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  const places = many ? gl.createBuffer() : null;
  if (places) {
    gl.bindBuffer(gl.ARRAY_BUFFER, places);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(3, 1);
  }
  gl.bindVertexArray(null);
  const type = mesh.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  let count = many ? 0 : 1;
  return {
    place(data: number[]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, places);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
      count = data.length / 4;
    },
    draw() {
      if (!count) return;
      if (!many) gl.vertexAttrib4f(3, 0, 0, 0, 0);
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.indices.length, type, 0, count);
      gl.bindVertexArray(null);
    },
  };
}

/** Writes all numbers into one picture and hangs a small piece of it on every seat. */
function uploadLabels(gl: WebGL2RenderingContext, layout: Layout) {
  const labels = buildLabels(layout);
  const [columns, cell, line] = [16, 64, 40];
  const canvas = document.createElement("canvas");
  canvas.width = columns * cell;
  canvas.height = Math.ceil(labels.length / columns) * line + 1;
  const c = canvas.getContext("2d")!;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const data: number[] = [];
  labels.forEach(({ text, at, right, up, yellow }, i) => {
    const [x, y] = [(i % columns) * cell, Math.floor(i / columns) * line];
    if (yellow) {
      c.fillStyle = "#050505";
      c.fillRect(x, y, cell, line);
      c.fillStyle = "#ffc400";
      c.font = "bold 17px sans-serif";
      const [row, numbers] = text.split(" ");
      c.fillText(row, x + cell / 2, y + 11);
      c.fillText(numbers, x + cell / 2, y + 29);
    } else {
      c.fillStyle = "#fff";
      c.font = "bold 24px sans-serif";
      c.fillText(text, x + cell / 2, y + line / 2 + 1);
    }
    const corner = (a: number, b: number) => {
      const p = at.map((v, k) => v + right[k] * a + up[k] * b);
      return [
        ...p,
        (x + 0.5 + a * (cell - 1)) / canvas.width,
        (y + 0.5 + (1 - b) * (line - 1)) / canvas.height,
      ];
    };
    data.push(
      ...corner(0, 0),
      ...corner(1, 0),
      ...corner(1, 1),
      ...corner(0, 0),
      ...corner(1, 1),
      ...corner(0, 1),
    );
  });
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  gl.bindVertexArray(null);
  return {
    texture,
    draw() {
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 5);
      gl.bindVertexArray(null);
    },
  };
}
