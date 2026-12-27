import {
  Group,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  ShadowMaterial,
  Vector3,
} from 'three'
import type { DiceSkin } from '@/lib/diceSkin'
import type { Throw } from '@/lib/throws'
import { COIN_RADIUS, COIN_THICKNESS, coinModel, diceMaker, setup, type DiceMaker } from './models'
import { dieShape, restingAt } from './shapes'

/** Seconds. */
const ROLL = 1.25
const ACE = 0.75
const FLIP = 1.5
const REST = 1.5
const FADE = 0.35

const SLOT = 3.1
const FOV = 32
const TILT = 0.5
/** Table seen from top to bottom when there are few dice. */
const VIEW = 15
const COIN_SCALE = 1.25

/** Something in the air: placed for each moment from 0 (leaving) to 1 (still). */
interface Flying {
  start: number
  time: number
  mesh: Group
  place: (p: number) => void
}

const UP = new Vector3(0, 1, 0)
const settle = (p: number) => 1 - (1 - p) ** 3

function flyingDie(
  dice: DiceMaker,
  d: { sides: number; face: number; wild: boolean },
  at: Vector3,
  /** Where the hand is, and how far. */
  heading: number,
  reach: number,
  ace: boolean,
): Pick<Flying, 'mesh' | 'place'> {
  const { mesh, solid, value } = dice.die(d.sides, d.wild, d.face)
  const { corners } = dieShape(solid)
  const rest = restingAt(solid, value, (Math.random() - 0.5) * 0.7)
  // One hand throws them all; an ace drops back on the table by its die.
  const angle = ace ? Math.random() * 2 * Math.PI : heading + (Math.random() - 0.5) * 0.7
  const from = new Vector3(Math.sin(angle), 0, Math.cos(angle))
  const side = new Vector3(from.z, 0, -from.x)
  const distance = ace ? 1.5 + Math.random() * 2 : reach * (0.95 + Math.random() * 0.2)
  const curve = ace ? 0 : (Math.random() - 0.5) * 9
  const hops = 1.5 + Math.floor(Math.random() * 3)
  const axis = new Vector3()
    .crossVectors(from, UP)
    .add(new Vector3(0, (Math.random() - 0.5) * 0.7, 0))
    .normalize()
  const turns = ace ? 9 : distance / 1.15
  const drop = ace ? 7 : 2 + Math.random() * 4
  const spin = new Quaternion()
  const point = new Vector3()
  return {
    mesh,
    place(p) {
      const left = 1 - settle(p)
      mesh.quaternion.copy(spin.setFromAxisAngle(axis, turns * left)).multiply(rest)
      // Whatever corner is lowest touches the table.
      let low = Infinity
      for (const c of corners) low = Math.min(low, point.copy(c).applyQuaternion(mesh.quaternion).y)
      const hop = drop * Math.abs(Math.cos(p * Math.PI * hops)) * (1 - p) ** 2.2
      mesh.position
        .copy(at)
        .addScaledVector(from, distance * left)
        .addScaledVector(side, curve * left * (1 - left))
      mesh.position.y = hop - low
    },
  }
}

function flyingCoin(mesh: Group, view: number, heading: number, reach: number): Flying {
  mesh.scale.setScalar(COIN_SCALE)
  const side = Math.random() < 0.5 ? Math.PI : 0
  const lying = new Quaternion()
    .setFromAxisAngle(UP, (Math.random() - 0.5) * 0.5)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), side))
  // Tumbles around any line of the table, from anywhere, to anywhere near.
  const line = Math.random() * 2 * Math.PI
  const axis = new Vector3(Math.cos(line), 0, Math.sin(line))
  const turns = (4 + Math.floor(Math.random() * 5)) * 2 * Math.PI
  const height = view * (0.9 + Math.random() * 0.9)
  const from = new Vector3(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(reach)
  const to = new Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(4)
  const spin = new Quaternion()
  return {
    start: 0,
    time: FLIP,
    mesh,
    place(p) {
      const air = Math.min(1, p / 0.68)
      const after = Math.max(0, (p - 0.68) / 0.32)
      // Spins in the air, then rocks until it lies flat.
      const tilt =
        air < 1
          ? turns * (1 - air) + 0.5 * air
          : 0.5 * (1 - after) ** 2 * Math.cos(after * Math.PI * 4)
      mesh.quaternion.copy(spin.setFromAxisAngle(axis, tilt)).multiply(lying)
      const low =
        COIN_SCALE *
        (COIN_RADIUS * Math.abs(Math.sin(tilt)) + (COIN_THICKNESS / 2) * Math.abs(Math.cos(tilt)))
      const hop = 1.2 * Math.abs(Math.sin(after * Math.PI * 2)) * (1 - after) ** 2
      mesh.position.lerpVectors(from, to, air)
      mesh.position.y = low + hop + height * air * (1 - air)
    },
  }
}

/** The table over the page where dice and Bennies are thrown. */
export function createStage(host: HTMLElement) {
  const { renderer, scene, sun, dispose } = setup(host)
  const camera = new PerspectiveCamera(FOV, 1, 1, 200)
  const ground = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial({ opacity: 0.45 }))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  const table = new Group()
  scene.add(table)
  let dice: DiceMaker | undefined
  let coin: ReturnType<typeof coinModel> | undefined
  let frame = 0
  let skip = () => {}

  const clear = () => {
    cancelAnimationFrame(frame)
    skip = () => {}
    table.clear()
    dice?.dispose()
    coin?.dispose()
    dice = coin = undefined
    host.style.opacity = '0'
  }

  /** Points the camera so that many dice fit, whatever the screen. */
  const frameUp = (count: number) => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    let best = { cols: 1, view: Infinity }
    for (let cols = 1; cols <= count; cols++) {
      const rows = Math.ceil(count / cols)
      const view = Math.max((rows + 0.6) * SLOT, ((cols + 0.4) * SLOT) / camera.aspect)
      // Side by side while there is room for it.
      if (Math.max(VIEW, view) <= Math.max(VIEW, best.view)) best = { cols, view }
    }
    const view = Math.max(VIEW, best.view)
    const far = view / 2 / Math.tan((FOV * Math.PI) / 360)
    camera.position.set(0, far * Math.cos(TILT), far * Math.sin(TILT))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    const wide = (view * Math.max(1, camera.aspect)) / 1.6 + 2
    const s = sun.shadow.camera
    s.left = s.bottom = -wide
    s.right = s.top = wide
    s.updateProjectionMatrix()
    // Any side of the screen, from just past its edge.
    const heading = Math.random() * 2 * Math.PI
    const reach =
      SLOT * 1.5 +
      Math.min(
        (view * camera.aspect) / 2 / Math.max(0.01, Math.abs(Math.sin(heading))),
        view / 2 / Math.max(0.01, Math.abs(Math.cos(heading))),
      ) *
        1.25
    return { cols: best.cols, heading, reach, view }
  }

  return {
    /** `onLanded` is called once the result can be read. */
    play(what: Throw, skin: DiceSkin, onLanded: () => void) {
      clear()
      const flying: Flying[] = []
      if (what.coin) {
        const { heading, reach, view } = frameUp(1)
        coin = coinModel()
        flying.push(flyingCoin(coin.mesh, view, heading, reach))
      } else {
        const maker = (dice = diceMaker(skin))
        const all = what.dice.flatMap((d) => d.faces.map((face, wave) => ({ ...d, face, wave })))
        const { cols, heading, reach } = frameUp(all.length)
        const rows = Math.ceil(all.length / cols)
        all.forEach((d, i) => {
          const row = Math.floor(i / cols)
          const inRow = row === rows - 1 ? all.length - row * cols : cols
          const at = new Vector3(
            ((i % cols) - (inRow - 1) / 2) * SLOT + (Math.random() - 0.5) * 0.3,
            0,
            (row - (rows - 1) / 2) * SLOT + (Math.random() - 0.5) * 0.3,
          )
          flying.push({
            start: d.wave ? ROLL + (d.wave - 1) * ACE : 0,
            time: d.wave ? ACE : ROLL * (0.85 + Math.random() * 0.15),
            ...flyingDie(maker, d, at, heading, reach, d.wave > 0),
          })
        })
      }
      for (const f of flying) table.add(f.mesh)
      const end = Math.max(...flying.map((f) => f.start + f.time))

      let begin = performance.now()
      let landed = false
      skip = () => {
        begin = Math.min(begin, performance.now() - end * 1000)
      }
      const step = () => {
        const now = (performance.now() - begin) / 1000
        for (const f of flying) {
          f.mesh.visible = now >= f.start
          if (f.mesh.visible) f.place(Math.min(1, (now - f.start) / f.time))
        }
        if (now >= end && !landed) {
          landed = true
          onLanded()
        }
        if (now >= end + REST + FADE) return clear()
        host.style.opacity = String(Math.min(1, 1 - (now - end - REST) / FADE))
        renderer.render(scene, camera)
        frame = requestAnimationFrame(step)
      }
      step()
    },
    /** Straight to the result. */
    skip: () => skip(),
    dispose() {
      clear()
      ground.geometry.dispose()
      ground.material.dispose()
      dispose()
    },
  }
}

export type Stage = ReturnType<typeof createStage>

/** A few dice turning, to choose how they look. */
export function createPreview(host: HTMLElement, still: boolean) {
  const { renderer, scene, dispose } = setup(host)
  const camera = new PerspectiveCamera(24, 1, 1, 60)
  camera.position.set(0, 2.5, 14)
  camera.lookAt(0, 0, 0)
  const row = new Group()
  scene.add(row)
  let dice: DiceMaker | undefined
  let frame = 0
  const draw = () => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // Four dice side by side, at any width.
    camera.fov = Math.max(14, (Math.atan(6.4 / camera.aspect / 14) * 360) / Math.PI)
    camera.updateProjectionMatrix()
    const now = still ? 0 : performance.now() / 1000
    row.children.forEach((m, i) => m.rotation.set(0.45 + now * 0.35, 0.6 + now * 0.5 + i, 0))
    renderer.render(scene, camera)
    if (!still) frame = requestAnimationFrame(draw)
  }
  return {
    show(skin: DiceSkin) {
      cancelAnimationFrame(frame)
      row.clear()
      dice?.dispose()
      const maker = (dice = diceMaker(skin))
      for (const sides of [8, 10, 12]) row.add(maker.die(sides, false).mesh)
      row.add(maker.die(6, true).mesh)
      row.children.forEach((m, i) => (m.position.x = (i - 1.5) * 3.1))
      draw()
    },
    dispose() {
      cancelAnimationFrame(frame)
      dice?.dispose()
      dispose()
    },
  }
}
