import {
  AmbientLight,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { DiceSkin } from '@/lib/diceSkin'
import { LOGO_PATH } from '@/lib/logo'
import { dieShape, orient, solidFor } from './shapes'

/** A transparent canvas over the page, with its light. Throws without WebGL. */
export function setup(host: HTMLElement) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
  host.append(renderer.domElement)

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04)
  pmrem.dispose()
  scene.environment = environment.texture
  scene.environmentIntensity = 0.55
  const sun = new DirectionalLight('#fff6e6', 1.5)
  sun.position.set(-7, 16, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 5
  scene.add(sun, new AmbientLight('#ffffff', 0.25))

  return {
    renderer,
    scene,
    sun,
    dispose() {
      environment.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}

const MARK = new PlaneGeometry(1, 1)

function numberTexture(text: string): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')!
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const size = text.length > 2 ? 58 : text.length > 1 ? 88 : 108
  g.font = `bold ${size}px Georgia, 'Times New Roman', serif`
  g.fillText(text, 64, 66)
  // Upside down they would be each other.
  if (text === '6' || text === '9') g.fillRect(40, 114, 48, 8)
  const texture = new CanvasTexture(canvas)
  texture.anisotropy = 8
  return texture
}

/** Dice of one skin; what they are made of is shared and freed together. */
export function diceMaker(skin: DiceSkin) {
  const textures = new Map<string, CanvasTexture>()
  const inks = new Map<string, Material>()
  const bodies = new Map<string, Material>()

  const bodyOf = (color: string) => {
    let m = bodies.get(color)
    if (!m) {
      m = new MeshPhysicalMaterial({
        color,
        flatShading: true,
        ...(skin.finish === 'plastic' && {
          roughness: 0.38,
          clearcoat: 0.6,
          clearcoatRoughness: 0.2,
        }),
        ...(skin.finish === 'metal' && { metalness: 1, roughness: 0.27, envMapIntensity: 1.8 }),
        ...(skin.finish === 'crystal' && {
          roughness: 0.06,
          clearcoat: 1,
          transparent: true,
          opacity: 0.8,
          emissive: new Color(color),
          emissiveIntensity: 0.35,
        }),
      })
      bodies.set(color, m)
    }
    return m
  }
  const inkOf = (text: string, color: string) => {
    const key = `${text} ${color}`
    let m = inks.get(key)
    if (!m) {
      const map = textures.get(text) ?? numberTexture(text)
      textures.set(text, map)
      m = new MeshBasicMaterial({
        map,
        color,
        transparent: true,
        toneMapped: false,
        depthWrite: false,
      })
      inks.set(key, m)
    }
    return m
  }

  return {
    /** `face` is the result: `value` says which side of the solid carries it. */
    die(sides: number, wild: boolean, face?: number) {
      const solid = solidFor(sides)
      const { geometry, marks } = dieShape(solid)
      const mesh = new Group()
      const body = new Mesh(geometry, bodyOf(wild ? skin.wildBody : skin.body))
      body.castShadow = true
      mesh.add(body)
      // Odd dice (d3, d100) borrow a solid: a big result takes one of its sides.
      const value = face !== undefined && face <= solid ? face : 1
      for (const m of marks) {
        const number =
          m.value === value && face !== undefined ? face : ((m.value - 1) % sides) + 1
        const mark = new Mesh(MARK, inkOf(String(number), wild ? skin.wildInk : skin.ink))
        mark.scale.setScalar(m.size)
        mark.position.copy(m.center).addScaledVector(m.normal, 0.006)
        mark.quaternion.copy(orient(new Vector3(0, 0, 1), new Vector3(0, 1, 0), m.normal, m.up))
        mark.renderOrder = 1
        mesh.add(mark)
      }
      return { mesh, solid, value }
    },
    dispose() {
      for (const x of [...textures.values(), ...inks.values(), ...bodies.values()]) x.dispose()
    },
  }
}

export type DiceMaker = ReturnType<typeof diceMaker>

export const COIN_RADIUS = 2.1
export const COIN_THICKNESS = 0.3

/** Relief of the Benny: the app's logo, on both sides. */
function coinRelief(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const g = canvas.getContext('2d')!
  g.fillStyle = '#8f8f8f'
  g.fillRect(0, 0, 512, 512)
  g.translate(256, 256)
  g.strokeStyle = g.fillStyle = '#fff'
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20
    g.beginPath()
    g.arc(Math.cos(a) * 208, Math.sin(a) * 208, 6, 0, 7)
    g.fill()
  }
  g.lineWidth = 7
  g.beginPath()
  g.arc(0, 0, 182, 0, 7)
  g.stroke()
  const logo = 330
  g.scale(logo / 512, logo / 512)
  g.translate(-256, -256)
  g.fill(new Path2D(LOGO_PATH))
  return canvas
}

/** The Benny, lying flat. */
export function coinModel(): { mesh: Group; dispose: () => void } {
  const mesh = new Group()
  const used: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => {
    used.push(x)
    return x
  }
  const gold = { color: '#e2a93a', metalness: 1, roughness: 0.3, envMapIntensity: 1.9 }

  const relief = coinRelief()
  const map = keep(new CanvasTexture(relief))
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const bumpMap = keep(new CanvasTexture(relief))
  const face = keep(
    new MeshStandardMaterial({ ...gold, color: '#ffc95c', map, bumpMap, bumpScale: 6 }),
  )
  const ridges = document.createElement('canvas')
  ridges.width = 8
  ridges.height = 1
  const g = ridges.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 4, 1)
  const reeds = keep(new CanvasTexture(ridges))
  reeds.wrapS = RepeatWrapping
  reeds.repeat.set(90, 1)
  const edge = keep(new MeshStandardMaterial({ ...gold, bumpMap: reeds, bumpScale: 4 }))
  const disc = new Mesh(
    keep(new CylinderGeometry(COIN_RADIUS, COIN_RADIUS, COIN_THICKNESS, 72)),
    [edge, face, face],
  )
  disc.castShadow = true
  mesh.add(disc)
  const rim = keep(new TorusGeometry(COIN_RADIUS - 0.09, 0.09, 10, 72))
  const plain = keep(new MeshStandardMaterial(gold))
  for (const s of [-1, 1]) {
    const ring = new Mesh(rim, plain)
    ring.rotation.x = Math.PI / 2
    ring.position.y = (s * COIN_THICKNESS) / 2
    mesh.add(ring)
  }
  return { mesh, dispose: () => used.forEach((x) => x.dispose()) }
}
