/** Small helpers that build the triangles of the hall. No model files are involved. */

export type Vec = [number, number, number];

/** Position (3), normal (3), material (1), spare value for the material (1). */
export const STRIDE = 8;

export interface Mesh {
  vertices: Float32Array;
  indices: Uint16Array | Uint32Array;
}

export class Builder {
  private v: number[] = [];
  private i: number[] = [];

  get count() {
    return this.v.length / STRIDE;
  }

  vertex(p: Vec, n: Vec, material: number, extra = 0) {
    this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], material, extra);
    return this.count - 1;
  }

  /** Four corners, counter-clockwise when you look at the visible side. */
  quad(a: Vec, b: Vec, c: Vec, d: Vec, material: number, extra = 0) {
    const n = normalize(cross(sub(b, a), sub(d, a)));
    const [i, j, k, l] = [a, b, c, d].map((p) => this.vertex(p, n, material, extra));
    this.i.push(i, j, k, i, k, l);
  }

  /** A box between two corners. `skip` leaves out sides that nobody can see. */
  box([x0, y0, z0]: Vec, [x1, y1, z1]: Vec, material: number, extra = 0, skip = "") {
    const side = (name: string, a: Vec, b: Vec, c: Vec, d: Vec) => {
      if (!skip.includes(name)) this.quad(a, b, c, d, material, extra);
    };
    side("r", [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    side("l", [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    side("t", [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    side("b", [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    side("f", [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    side("n", [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  }

  /**
   * A box with round edges that can be bent into any shape. `half` is the size from the
   * middle, `radius` the roundness, `steps` how finely an edge is divided.
   */
  soft(
    half: Vec,
    radius: number,
    steps: number,
    material: number,
    extra: number | ((p: Vec) => number),
    shape: (p: Vec) => Vec,
  ) {
    const knots = half.map((h) => {
      const r = Math.min(radius, h);
      const edge = Array.from(
        { length: steps + 1 },
        (_, k) => h - r + r * Math.sin((k / steps) * (Math.PI / 2)),
      );
      return [
        ...edge.map((e) => -e).reverse(),
        ...(h - r > 0.12 ? [0] : []),
        ...edge,
      ].filter((e, k, all) => !k || e - all[k - 1] > 1e-6);
    });
    const ids = new Map<number, number>();
    const points: Vec[] = [];
    const extras: number[] = [];
    const faces: number[] = [];
    const point = (p: Vec) => {
      // Tenths of a millimetre, three numbers packed into one.
      const key = p.reduce((all, c) => all * 1e5 + Math.round(c * 1e4) + 5e4, 0);
      let id = ids.get(key);
      if (id === undefined) {
        const r = Math.min(radius, ...half);
        const inner = p.map((c, a) =>
          Math.max(-half[a] + r, Math.min(half[a] - r, c)),
        ) as Vec;
        const out = sub(p, inner);
        const length = Math.hypot(...out) || 1;
        const round = inner.map((c, a) => c + (out[a] / length) * r) as Vec;
        id = points.push(shape(round)) - 1;
        extras.push(typeof extra === "function" ? extra(round) : extra);
        ids.set(key, id);
      }
      return id;
    };
    for (const axis of [0, 1, 2]) {
      const [u, w] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const sign of [-1, 1]) {
        const at = (i: number, j: number) => {
          const p: Vec = [0, 0, 0];
          p[axis] = sign * half[axis];
          p[u] = knots[u][i];
          p[w] = knots[w][j];
          return point(p);
        };
        for (let i = 0; i + 1 < knots[u].length; i++)
          for (let j = 0; j + 1 < knots[w].length; j++) {
            const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
            if (sign > 0) faces.push(a, b, c, a, c, d);
            else faces.push(a, c, b, a, d, c);
          }
      }
    }
    const normals = points.map((): Vec => [0, 0, 0]);
    for (let f = 0; f < faces.length; f += 3) {
      const [a, b, c] = [faces[f], faces[f + 1], faces[f + 2]];
      const n = cross(sub(points[b], points[a]), sub(points[c], points[a]));
      for (const id of [a, b, c]) for (let k = 0; k < 3; k++) normals[id][k] += n[k];
    }
    const base = this.count;
    points.forEach((p, id) =>
      this.vertex(p, normalize(normals[id]), material, extras[id]),
    );
    for (const f of faces) this.i.push(base + f);
  }

  build(): Mesh {
    const Index = this.count > 65535 ? Uint32Array : Uint16Array;
    return { vertices: new Float32Array(this.v), indices: new Index(this.i) };
  }
}

export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const normalize = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Column-major 4 x 4 matrix: perspective times view, for a head at `eye`. */
export function camera(
  eye: Vec,
  yaw: number,
  pitch: number,
  roll: number,
  fovY: number,
  aspect: number,
): Float32Array {
  const near = 0.12;
  const far = 40;
  const f = 1 / Math.tan(fovY / 2);
  const [cy, sy, cp, sp, cr, sr] = [
    Math.cos(yaw),
    Math.sin(yaw),
    Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(roll),
    Math.sin(roll),
  ];
  const forward: Vec = [sy * cp, sp, -cy * cp];
  const right0: Vec = [cy, 0, sy];
  const up0 = cross(right0, forward);
  const right = right0.map((c, i) => c * cr + up0[i] * sr) as Vec;
  const up = up0.map((c, i) => c * cr - right0[i] * sr) as Vec;
  const dot = (a: Vec) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
  const px = f / aspect;
  const a = (far + near) / (near - far);
  const b = (2 * far * near) / (near - far);
  const m = new Float32Array(16);
  for (let c = 0; c < 3; c++) {
    m[c * 4] = px * right[c];
    m[c * 4 + 1] = f * up[c];
    m[c * 4 + 2] = -a * forward[c];
    m[c * 4 + 3] = forward[c];
  }
  m[12] = -px * dot(right);
  m[13] = -f * dot(up);
  m[14] = a * dot(forward) + b;
  m[15] = -dot(forward);
  return m;
}
