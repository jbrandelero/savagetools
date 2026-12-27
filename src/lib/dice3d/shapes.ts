import { Matrix4, Quaternion, Vector3 } from 'three'
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js'

/** A number printed on a die. */
interface Mark {
  value: number
  center: Vector3
  normal: Vector3
  up: Vector3
  size: number
}

export interface DieShape {
  geometry: ConvexGeometry
  marks: Mark[]
  /** Corners, to keep the die on the table while it turns. */
  corners: Vector3[]
}

const PHI = (1 + Math.sqrt(5)) / 2
const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const SIGNS = [-1, 1]

const cube = () => SIGNS.flatMap((x) => SIGNS.flatMap((y) => SIGNS.map((z) => V(x, y, z))))
const CORNERS: Record<number, () => Vector3[]> = {
  4: () => [V(1, 1, 1), V(1, -1, -1), V(-1, 1, -1), V(-1, -1, 1)],
  6: cube,
  8: () => SIGNS.flatMap((s) => [V(s, 0, 0), V(0, s, 0), V(0, 0, s)]),
  10: () => {
    // The height of the ring that keeps the ten kites flat.
    const c = Math.cos(Math.PI / 5)
    const h = (1 - c) / (1 + c)
    return [
      V(0, 1, 0),
      V(0, -1, 0),
      ...Array.from({ length: 10 }, (_, i) =>
        V(Math.cos((i * Math.PI) / 5), i % 2 ? h : -h, Math.sin((i * Math.PI) / 5)),
      ),
    ]
  },
  12: () => [
    ...cube(),
    ...SIGNS.flatMap((a) =>
      SIGNS.flatMap((b) => [
        V(0, a / PHI, b * PHI),
        V(a / PHI, b * PHI, 0),
        V(a * PHI, 0, b / PHI),
      ]),
    ),
  ],
  20: () =>
    SIGNS.flatMap((a) =>
      SIGNS.flatMap((b) => [V(0, a, b * PHI), V(a, b * PHI, 0), V(a * PHI, 0, b)]),
    ),
}

const RADIUS: Record<number, number> = { 4: 1.45, 6: 1.32, 8: 1.35, 10: 1.35, 12: 1.3, 20: 1.4 }
/** Height of the number against the radius that fits in the face. */
const INK: Record<number, number> = { 6: 1.25, 8: 1.05, 10: 1.05, 12: 1.1, 20: 0.95 }

interface Face {
  normal: Vector3
  center: Vector3
  /** In order around the face. */
  corners: Vector3[]
}

/** Every plane through three corners that leaves the others on one side. */
function facesOf(corners: Vector3[]): Face[] {
  const faces: Face[] = []
  const n = corners.length
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const normal = corners[j].clone().sub(corners[i]).cross(corners[k].clone().sub(corners[i]))
        if (normal.length() < 1e-6) continue
        normal.normalize()
        if (normal.dot(corners[i]) < 0) normal.negate()
        const at = normal.dot(corners[i])
        if (corners.some((c) => normal.dot(c) > at + 1e-4)) continue
        if (faces.some((f) => f.normal.dot(normal) > 0.9999)) continue
        const on = corners.filter((c) => normal.dot(c) > at - 1e-4)
        const center = on.reduce((s, c) => s.add(c), V(0, 0, 0)).divideScalar(on.length)
        const x = on[0].clone().sub(center).normalize()
        const y = normal.clone().cross(x)
        const angle = (c: Vector3) => {
          const d = c.clone().sub(center)
          return Math.atan2(d.dot(y), d.dot(x))
        }
        faces.push({ normal, center, corners: on.sort((a, b) => angle(a) - angle(b)) })
      }
  return faces
}

/** The solid whose faces can carry that many results. */
export const solidFor = (sides: number) => [4, 6, 8, 10, 12, 20].find((n) => n >= sides) ?? 20

const cache = new Map<number, DieShape>()

export function dieShape(solid: number): DieShape {
  const known = cache.get(solid)
  if (known) return known
  const raw = CORNERS[solid]()
  const scale = RADIUS[solid] / Math.max(...raw.map((c) => c.length()))
  const corners = raw.map((c) => c.multiplyScalar(scale))
  const faces = facesOf(corners)
  // Each corner pulled into its faces: the hull of those has its edges cut.
  const cut = faces.flatMap((f) => f.corners.map((c) => c.clone().lerp(f.center, 0.09)))

  let marks: Mark[]
  if (solid === 4) {
    // Read at the tip: each face says the number of its three corners.
    marks = faces.flatMap((f) =>
      f.corners.map((c) => ({
        value: corners.indexOf(c) + 1,
        center: f.center.clone().lerp(c, 0.42),
        normal: f.normal,
        up: c.clone().sub(f.center).normalize(),
        size: 0.62,
      })),
    )
  } else {
    // Opposite faces add up to one more than the highest, as on real dice.
    const values = new Map<Face, number>()
    let pair = 1
    for (const f of faces) {
      if (values.has(f)) continue
      const back = faces.find((g) => g.normal.dot(f.normal) < -0.9999)
      const low = pair % 2 ? pair : solid + 1 - pair
      values.set(f, low)
      if (back) values.set(back, solid + 1 - low)
      pair++
    }
    marks = faces.map((f) => {
      // Upright on a cube's edge, or towards the farthest corner of the rest.
      const top =
        solid === 6
          ? f.corners[0].clone().lerp(f.corners[1], 0.5)
          : f.corners.reduce((a, b) =>
              b.distanceTo(f.center) > a.distanceTo(f.center) + 1e-4 ? b : a,
            )
      const inner = Math.min(
        ...f.corners.map((a, i) => {
          const edge = f.corners[(i + 1) % f.corners.length].clone().sub(a).normalize()
          const to = f.center.clone().sub(a)
          return to.sub(edge.multiplyScalar(to.dot(edge))).length()
        }),
      )
      return {
        value: values.get(f)!,
        center: f.center,
        normal: f.normal,
        up: top.clone().sub(f.center).normalize(),
        size: inner * INK[solid],
      }
    })
  }
  const shape = { geometry: new ConvexGeometry(cut), marks, corners: cut }
  cache.set(solid, shape)
  return shape
}

/** Turns the body so `normal` and `up` point where asked. */
export function orient(normal: Vector3, up: Vector3, toNormal: Vector3, toUp: Vector3): Quaternion {
  const from = new Matrix4().makeBasis(up.clone().cross(normal), up, normal)
  const to = new Matrix4().makeBasis(toUp.clone().cross(toNormal), toUp, toNormal)
  return new Quaternion().setFromRotationMatrix(to.multiply(from.transpose()))
}

/** How the die lies on the table (y is up, −z away from the player) showing a value. */
export function restingAt(solid: number, value: number, yaw: number): Quaternion {
  const { marks } = dieShape(solid)
  const mark = marks.find((m) => m.value === value) ?? marks[0]
  const away = V(Math.sin(yaw), 0, -Math.cos(yaw))
  if (solid !== 4) return orient(mark.normal, mark.up, V(0, 1, 0), away)
  // The tip up, with one of the faces that carry it towards the player. On a
  // tetrahedron the way to a corner leans this much from the face's normal.
  const tip = mark.normal
    .clone()
    .multiplyScalar(1 / 3)
    .add(mark.up.clone().multiplyScalar(Math.sqrt(8) / 3))
  const front = mark.normal.clone().addScaledVector(tip, -mark.normal.dot(tip)).normalize()
  return orient(tip, front.negate(), V(0, 1, 0), away)
}
