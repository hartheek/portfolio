import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { reduced } from './Diagram'
import { floors } from './floors'

export type Power = 'mains' | 'battery' | 'generator'
const FH = 5, L = -9, R = 9, SHAFT = -10.7, D = 3.4
const FIBER = '#ffc400', AQUA = '#19c9c0', VIOLET = '#a45cff'
const rackX = Array.from({ length: 12 }, (_, i) => -7.4 + i * 1.38)

/** Where each station stands on its floor. Rack floors snap to a rack. */
export function stationX(f: number, s: number) {
  const n = floors[f].stations.length
  if (floors[f].racks) {
    const gap = Math.max(1, Math.floor(11 / Math.max(1, n - 1)))
    return rackX[n === 1 ? 5 : Math.min(11, Math.floor((11 - gap * (n - 1)) / 2) + s * gap)]
  }
  return n === 1 ? 0 : -4.5 + s * 9 / (n - 1)
}

const NAVY = new THREE.Color('#0d1550')
const BERRY = new THREE.Color('#8f1d6e')
/** A floor's color, deepened by `k`. Warm colors go toward berry, because navy turns them brown. */
const tint = (c: string, k: number) => { const q = new THREE.Color(c); return '#' + q.lerp(q.r > .9 && q.b < .2 ? BERRY : NAVY, k).getHexString() }
const std = (color: string, o: object = {}) => <meshStandardMaterial color={color} roughness={.6} metalness={.1} {...o} />
const glow = (color: string, k = 1) => <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(k)} toneMapped={false} />

function textTexture(text: string, w: number, h: number, size: number, color: string) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  const draw = () => {
    const g = c.getContext('2d')!; g.clearRect(0, 0, w, h); g.fillStyle = color
    g.font = `800 ${size}px 'Archivo Variable', sans-serif`; g.textBaseline = 'middle'; g.fillText(text, 8, h / 2); t.needsUpdate = true
  }
  draw(); document.fonts.load(`800 ${size}px 'Archivo Variable'`).then(draw)
  return t
}

function Shell({ power, current }: { power: Power; current: number }) {
  const signs = useMemo(() => floors.map(f => textTexture(f.n, 256, 256, 230, '#ffffff')), [])
  const lamp = power === 'mains' ? ['#eaf4ff', 1.5] as const : power === 'generator' ? ['#ffe2ac', 1.15] as const : ['#ff3b1f', .9] as const
  return <>
    {floors.map((f, i) => {
      const y = i * FH, roof = i === floors.length - 1
      return <group key={f.id} position={[0, y, 0]}>
        <mesh position={[(L + R) / 2 - 1.2, -.2, 0]}><boxGeometry args={[R - L + 2.8, .4, D * 2]} />{std(tint(f.color, .62))}</mesh>
        <mesh position={[0, .011, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[R - L, D * 2]} />{std(tint(f.color, .42), { roughness: .4 })}</mesh>
        {Array.from({ length: 13 }, (_, k) => <mesh key={k} position={[L + 1.38 * (k + .5), .014, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[.02, D * 2]} />{std(tint(f.color, .66))}</mesh>)}
        <mesh position={[(L + R) / 2 - 1.2, -.2, D + .01]}><planeGeometry args={[R - L + 2.8, .07]} />{glow(f.color, current === i ? 2 : .9)}</mesh>
        {!roof && <>
          <mesh position={[0, FH / 2 - .2, -D]}><boxGeometry args={[R - L, FH - .4, .12]} />{std(tint(f.color, .58))}</mesh>
          <mesh position={[0, FH - .62, -D + .1]}><boxGeometry args={[R - L - .2, .08, .06]} />{glow(f.color, power === 'battery' ? .4 : 1.7)}</mesh>
          <mesh position={[R, FH / 2 - .2, 0]}><boxGeometry args={[.14, FH - .4, D * 2]} />{std(tint(f.color, .5))}</mesh>
          <mesh position={[L + 1.1, 2.6, -D + .08]}><planeGeometry args={[2.6, 2.6]} /><meshBasicMaterial map={signs[i]} transparent opacity={.5} /></mesh>
          {[-5.4, 0, 5.4].map((x, k) => <mesh key={x} position={[x, FH - .46, .6]} visible={power !== 'battery' || k === 1}><boxGeometry args={[3.6, .06, .22]} />{glow(lamp[0], lamp[1])}</mesh>)}
        </>}
      </group>
    })}
    <mesh position={[SHAFT, floors.length * FH / 2 - 1.4, -1.6]}><boxGeometry args={[2.4, floors.length * FH - 2, .1]} />{std('#1b2a86')}</mesh>
    {[-1.15, 1.15].map(x => <mesh key={x} position={[SHAFT + x, floors.length * FH / 2 - 1.4, 1.3]}><boxGeometry args={[.09, floors.length * FH - 2, .09]} />{std('#8fa4ff', { metalness: .4 })}</mesh>)}
    <mesh position={[0, -.45, 2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[340, 120]} />{std('#1a2272')}</mesh>
  </>
}

/** All racks, faceplates and status lights in the building, as three instanced meshes. */
function Racks() {
  const frames = useRef<THREE.InstancedMesh>(null), plates = useRef<THREE.InstancedMesh>(null), leds = useRef<THREE.InstancedMesh>(null)
  const spots = useMemo(() => floors.flatMap((f, i) => f.racks ? rackX.map(x => ({ x, i, color: f.color, ai: f.id === 'ai', net: f.id === 'network' })) : []), [])
  const U = 11, n = spots.length * U
  const paint = (i: number, on: boolean) => { const s = spots[Math.floor(i / 3 / U)]; return on ? (s.ai ? (i % 3 ? VIOLET : AQUA) : s.net ? (i % 3 ? '#35e07a' : FIBER) : i % 7 === 0 ? FIBER : '#35e07a') : '#16201f' }
  const c = useMemo(() => new THREE.Color(), [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    spots.forEach((s, k) => {
      frames.current!.setMatrixAt(k, m.makeTranslation(s.x, s.i * FH + 1.5, -1.6))
      for (let u = 0; u < U; u++) {
        const j = k * U + u, y = s.i * FH + .34 + u * .232
        plates.current!.setMatrixAt(j, m.makeTranslation(s.x, y, -.93))
        plates.current!.setColorAt(j, c.set(tint(s.color, (u * 7 + k * 3) % 5 === 0 ? .12 : (u + k) % 3 ? .55 : .4)))
        for (let q = 0; q < 3; q++) { leds.current!.setMatrixAt(j * 3 + q, m.makeTranslation(s.x + .2 + q * .1, y, -.885)); leds.current!.setColorAt(j * 3 + q, c.set(paint(j * 3 + q, true)).multiplyScalar(1.7)) }
      }
    })
    for (const r of [frames, plates, leds]) { r.current!.instanceMatrix.needsUpdate = true; if (r.current!.instanceColor) r.current!.instanceColor.needsUpdate = true; r.current!.computeBoundingSphere() }
  }, [spots])
  const still = useMemo(reduced, []), clock = useRef(0)
  useFrame((_, dt) => {
    if (still || (clock.current += dt) < .07) return
    clock.current = 0
    for (let k = 0; k < 70; k++) { const i = Math.floor(Math.random() * n * 3), on = Math.random() > .22; leds.current!.setColorAt(i, c.set(paint(i, on)).multiplyScalar(on ? 1.7 : 1)) }
    leds.current!.instanceColor!.needsUpdate = true
  })
  return <>
    <instancedMesh ref={frames} args={[undefined, undefined, spots.length]}><boxGeometry args={[1.24, 2.96, 1.3]} />{std('#121a5e')}</instancedMesh>
    <instancedMesh ref={plates} args={[undefined, undefined, n]}><boxGeometry args={[1.06, .19, .06]} />{std('#ffffff', { roughness: .4 })}</instancedMesh>
    <instancedMesh ref={leds} args={[undefined, undefined, n * 3]}><boxGeometry args={[.05, .05, .03]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
  </>
}

/** Yellow fiber raceway on each rack floor, cable drops, and packets of light. */
function Fiber() {
  const rows = floors.map((f, i) => ({ f, i })).filter(({ f }) => f.racks)
  const drops = useMemo(() => rows.flatMap(({ f, i }) => rackX.map((x, k) => {
    const curve = new THREE.CatmullRomCurve3([[x - .3, 3.62, -.75], [x - .34, 3.3, -.55], [x - .42, 2.7, -.76], [x - .44, 1.5 + (k % 3) * .4, -.86]].map(p => new THREE.Vector3(p[0], p[1] + i * FH, p[2])))
    return { g: new THREE.TubeGeometry(curve, 16, f.id === 'network' ? .05 : .03, 6), c: f.id === 'ai' ? AQUA : f.id === 'network' ? [FIBER, AQUA, VIOLET, '#ff7a1a'][k % 4] : FIBER }
  })), [])
  const pk = useRef<THREE.InstancedMesh>(null), N = 9, m = useMemo(() => new THREE.Matrix4(), []), still = useMemo(reduced, [])
  const riser = useRef<THREE.InstancedMesh>(null), burst = useRef<number[]>([]), shot = useRef<THREE.InstancedMesh>(null)
  useEffect(() => { const f = () => burst.current.push(0); addEventListener('probe', f); return () => removeEventListener('probe', f) }, [])
  useFrame(({ clock }, dt) => {
    const t = still ? 0 : clock.elapsedTime
    rows.forEach(({ i }, r) => { for (let k = 0; k < N; k++) { const dir = k % 2 ? 1 : -1, u = ((k / N + t * (.05 + k * .006) * dir) % 1 + 1) % 1; pk.current!.setMatrixAt(r * N + k, m.makeTranslation(L + .4 + u * (R - L - .8), i * FH + 3.72, -.66 - (k % 2) * .16)) } })
    for (let k = 0; k < 8; k++) { const u = (k / 8 + t * .07) % 1; riser.current!.setMatrixAt(k, m.makeTranslation(SHAFT + 1.45, u * (floors.length - 1) * FH, -1.2)) }
    // A measured request from the network panel shoots along the network floor and back.
    burst.current = burst.current.map(b => b + dt * 1.5).filter(b => b < 1)
    const net = floors.findIndex(f => f.id === 'network')
    for (let k = 0; k < 6; k++) { const b = burst.current[k], u = b === undefined ? 0 : 1 - Math.abs(1 - b * 2); shot.current!.setMatrixAt(k, b === undefined ? m.makeTranslation(0, -99, 0) : m.makeTranslation(L + .5 + u * (R - L - 1), net * FH + 3.72, -.55)) }
    pk.current!.instanceMatrix.needsUpdate = riser.current!.instanceMatrix.needsUpdate = shot.current!.instanceMatrix.needsUpdate = true
  })
  return <>
    {rows.map(({ i }) => <mesh key={i} position={[0, i * FH + 3.6, -.75]}><boxGeometry args={[R - L - .3, .13, .5]} />{std(FIBER, { roughness: .5 })}</mesh>)}
    {drops.map((d, i) => <mesh key={i} geometry={d.g}>{std(d.c, { roughness: .45 })}</mesh>)}
    <mesh position={[SHAFT + 1.45, (floors.length - 1) * FH / 2, -1.35]}><boxGeometry args={[.28, (floors.length - 1) * FH, .16]} />{std(FIBER)}</mesh>
    <instancedMesh ref={pk} args={[undefined, undefined, rows.length * N]} frustumCulled={false}><boxGeometry args={[.42, .07, .07]} />{glow('#ffffff', 2)}</instancedMesh>
    <instancedMesh ref={riser} args={[undefined, undefined, 8]} frustumCulled={false}><boxGeometry args={[.08, .5, .08]} />{glow('#ffffff', 2)}</instancedMesh>
    <instancedMesh ref={shot} args={[undefined, undefined, 6]} frustumCulled={false}><boxGeometry args={[1.5, .16, .16]} />{glow(AQUA, 3.4)}</instancedMesh>
  </>
}

/** Dusk sky and city, painted once onto a plane behind the building. */
function Sky() {
  const map = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 4096; c.height = 1024
    const g = c.getContext('2d')!, sky = g.createLinearGradient(0, 0, 0, 1024); let seed = 7
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
    ;[[0, '#101a6b'], [.38, '#2a2f9e'], [.62, '#6a3cb8'], [.8, '#e0568f'], [.92, '#ff8f5a'], [1, '#ffc861']].forEach(([p, q]) => sky.addColorStop(p as number, q as string))
    g.fillStyle = sky; g.fillRect(0, 0, 4096, 1024)
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(255,255,255,${.25 + rnd() * .7})`; const r = 1 + rnd() * 2; g.fillRect(rnd() * 4096, rnd() * 480, r, r) }
    ;[['#7a3aa8', 190, .16], ['#3a2a8e', 130, .3], ['#1b2274', 80, .45]].forEach(([q, h, lit]) => {
      for (let x = 0; x < 4096;) {
        const w = 40 + rnd() * 80, t = (h as number) * (.55 + rnd() * .9); g.fillStyle = q as string; g.fillRect(x, 1024 - t, w + 1, t)
        for (let y = 1024 - t + 10; y < 1010; y += 13) for (let k = x + 7; k < x + w - 8; k += 12) if (rnd() < (lit as number)) { g.fillStyle = rnd() < .75 ? '#ffd27a' : '#7fe0ff'; g.fillRect(k, y, 5, 6) }
        x += w
      }
    })
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
  }, [])
  return <mesh position={[0, 33, -52]}><planeGeometry args={[340, 85]} /><meshBasicMaterial map={map} /></mesh>
}

function Lobby() {
  const name = useMemo(() => textTexture('Hartheek Reddy Katta', 1024, 128, 88, '#ffffff'), [])
  return <group>
    <mesh position={[1.4, 2.25, -D + .1]}><planeGeometry args={[8.8, 1.1]} /><meshBasicMaterial map={name} transparent toneMapped={false} /></mesh>
    <RoundedBox args={[4.4, 1.15, 1]} radius={.12} position={[1.2, .58, -1.2]}>{std('#e9eef1')}</RoundedBox>
    <mesh position={[1.2, .18, -.68]}><boxGeometry args={[4.2, .06, .04]} />{glow(FIBER, 1.8)}</mesh>
    <mesh position={[2.2, 1.45, -1.2]} rotation={[0, .3, 0]}><boxGeometry args={[.9, .56, .05]} />{glow('#7fd8ff', .8)}</mesh>
    {[-6.4, -5.2, -4].map(x => <group key={x} position={[x, 0, .2]}><RoundedBox args={[.28, 1.05, 1.5]} radius={.06} position={[0, .52, 0]}>{std('#8b99a4', { metalness: .6 })}</RoundedBox><mesh position={[0, 1.07, .3]}><boxGeometry args={[.16, .02, .4]} />{glow('#35e07a', 1.8)}</mesh></group>)}
    {[6.2, 7.6].map((x, i) => <group key={x} position={[x, 0, -1.8 + i]}><mesh position={[0, .35, 0]}><cylinderGeometry args={[.4, .3, .7, 20]} />{std('#e9eef1')}</mesh>{[0, 1, 2, 3, 4].map(k => <mesh key={k} position={[Math.cos(k * 1.26) * .25, 1.15, Math.sin(k * 1.26) * .25]} rotation={[Math.sin(k * 1.26) * .5, 0, -Math.cos(k * 1.26) * .5]}><coneGeometry args={[.16, 1.2, 8]} />{std('#2f9d5b')}</mesh>)}</group>)}
  </group>
}

function Pipes({ i }: { i: number }) { // coolant loop above the GPU racks
  return <group position={[0, i * FH, 0]}>{[['#2f7bff', 4.02, -1.7], ['#ff5436', 4.02, -2.1]].map(([c, y, z]) => <group key={c as string}>
    <mesh position={[0, y as number, z as number]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.13, .13, R - L - .4, 14]} />{std(c as string, { metalness: .4, roughness: .3 })}</mesh>
    {rackX.map(x => <mesh key={x} position={[x + (c === '#2f7bff' ? .2 : -.2), 3.5, z as number]}><cylinderGeometry args={[.05, .05, 1, 8]} />{std(c as string)}</mesh>)}
  </group>)}</group>
}

function Ops({ i, power }: { i: number; power: Power }) {
  const wall = useMemo(() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  const acc = useRef(1), ph = useRef(0), pw = useRef(power); pw.current = power
  useFrame((_, dt) => {
    if ((acc.current += dt) < .1) return
    acc.current = 0; ph.current += .1
    const c = wall.image as HTMLCanvasElement, g = c.getContext('2d')!; g.fillStyle = '#0d151b'; g.fillRect(0, 0, 1024, 256)
    for (let k = 0; k < 8; k++) {
      const x = (k % 4) * 256, y = k < 4 ? 0 : 128, col = pw.current === 'battery' ? '#ff5436' : [AQUA, FIBER, '#35e07a', VIOLET][(k * 3) % 4]
      g.strokeStyle = '#25333d'; g.lineWidth = 6; g.strokeRect(x, y, 256, 128); g.fillStyle = g.strokeStyle = col; g.lineWidth = 4
      if (k % 3 === 1) for (let b = 0; b < 11; b++) { const h = 18 + 60 * Math.abs(Math.sin(b * 1.7 + ph.current * .6)); g.fillRect(x + 18 + b * 20, y + 108 - h, 13, h) }
      else { g.beginPath(); for (let b = 0; b <= 44; b++) { const v = y + 66 + 24 * Math.sin(b * .24 + ph.current * 1.3 + k) + 10 * Math.sin(b * .9 + ph.current * 2 + k); b ? g.lineTo(x + 18 + b * 5, v) : g.moveTo(x + 18, v) } g.stroke() }
    }
    wall.needsUpdate = true
  })
  return <group position={[0, i * FH, 0]}>
    <mesh position={[.6, 2.75, -D + .12]}><planeGeometry args={[12, 3]} /><meshBasicMaterial map={wall} /></mesh>
    {[-4.5, 0, 4.5].map(x => <group key={x} position={[x, 0, -.9]}>
      <RoundedBox args={[3, .1, 1.1]} radius={.04} position={[0, .95, 0]}>{std('#dfe6ea')}</RoundedBox>
      {[-1.3, 1.3].map(q => <mesh key={q} position={[q, .45, 0]}><boxGeometry args={[.08, .9, .8]} />{std('#6d7b86')}</mesh>)}
      {[-.7, .7].map(q => <mesh key={q} position={[q, 1.42, -.2]} rotation={[0, -q * .3, 0]}><boxGeometry args={[1.1, .66, .05]} />{glow('#1c5f73', 1)}</mesh>)}
    </group>)}
  </group>
}

function Roof({ y, power }: { y: number; power: Power }) {
  const fans = useRef<(THREE.Group | null)[]>([]), dish = useRef<THREE.Group>(null), still = useMemo(reduced, [])
  useFrame(({ clock }, dt) => { if (still) return; fans.current.forEach(f => f && (f.rotation.y += dt * (power === 'battery' ? 1 : 9))); dish.current!.rotation.y = -.5 + Math.sin(clock.elapsedTime * .3) * .35 })
  return <group position={[0, y, 0]}>
    {[-6.4, -3.6].map((x, k) => <group key={x} position={[x, 0, -1.3]}>
      <RoundedBox args={[2.4, 1.5, 2.2]} radius={.1} position={[0, .75, 0]}>{std('#aebac3', { metalness: .4 })}</RoundedBox>
      <mesh position={[0, 1.54, 0]}><cylinderGeometry args={[.88, .88, .1, 32]} />{std('#1a2128')}</mesh>
      <group ref={g => { fans.current[k] = g }} position={[0, 1.62, 0]}>{[0, 1, 2, 3].map(b => <mesh key={b} rotation={[0, b * Math.PI / 4, 0]}><boxGeometry args={[1.6, .04, .2]} />{std('#e9eef1')}</mesh>)}</group>
      {[.3, .55, .8, 1.05].map(h => <mesh key={h} position={[0, h, 1.12]}><boxGeometry args={[2, .06, .03]} />{std('#5c6a75')}</mesh>)}
    </group>)}
    <group position={[6, 0, -1]}>
      <RoundedBox args={[3, 1.5, 1.8]} radius={.1} position={[0, .75, 0]}>{std(FIBER)}</RoundedBox>
      <mesh position={[1, 1.9, 0]}><cylinderGeometry args={[.12, .12, .9, 12]} />{std('#59656f')}</mesh>
      <mesh position={[-.8, .9, .92]}><boxGeometry args={[.5, .2, .03]} />{glow(power === 'generator' ? '#35e07a' : power === 'battery' ? '#ff3b1f' : '#5c6a75', power === 'mains' ? 1 : 2.4)}</mesh>
    </group>
    <group position={[1.3, 0, -1.4]}>
      <mesh position={[0, .8, 0]}><cylinderGeometry args={[.12, .3, 1.6, 14]} />{std('#8b99a4')}</mesh>
      <group ref={dish} position={[0, 1.9, 0]}><group rotation={[-.75, 0, 0]}>
        <mesh rotation={[Math.PI, 0, 0]} position={[0, .9, 0]}><sphereGeometry args={[1.35, 32, 14, 0, Math.PI * 2, 0, Math.PI / 3]} />{std('#f2f5f7', { side: THREE.DoubleSide })}</mesh>
        <mesh position={[0, .6, 0]}><cylinderGeometry args={[.03, .03, 1.1, 8]} />{std('#59656f')}</mesh><mesh position={[0, 1.2, 0]}><sphereGeometry args={[.11, 14, 14]} />{glow('#ff3b1f', 2.4)}</mesh>
      </group></group>
    </group>
  </group>
}

type Walker = { x: number; y: number; moving: boolean; riding: boolean }
function Person({ floor, station, me }: { floor: number; station: number; me: React.MutableRefObject<Walker> }) {
  const g = useRef<THREE.Group>(null), legs = useRef<(THREE.Group | null)[]>([]), arms = useRef<(THREE.Group | null)[]>([]), cab = useRef<THREE.Group>(null)
  const phase = useRef(0), still = useMemo(reduced, [])
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, .1), w = me.current, ty = floor * FH, tx = stationX(floor, station)
    if (still) { w.x = tx; w.y = ty }
    const off = ty - w.y, needRide = Math.abs(off) > .001
    let dir = 0
    w.riding = false
    if (needRide) {
      if (Math.abs(w.x - SHAFT) > .02) { const s = Math.min(9 * dt, Math.abs(SHAFT - w.x)); dir = -1; w.x -= s }
      else { w.riding = true; w.y += Math.sign(off) * Math.min(Math.abs(off), dt * Math.min(15, 3.5 + Math.abs(off) * 3)) }
    } else if (Math.abs(tx - w.x) > .02) { dir = Math.sign(tx - w.x); w.x += dir * Math.min(6.4 * dt, Math.abs(tx - w.x)) }
    w.moving = dir !== 0
    phase.current += dt * 11
    const sw = w.moving ? Math.sin(phase.current) * .75 : 0
    legs.current.forEach((l, i) => l && (l.rotation.x = i ? sw : -sw)); arms.current.forEach((a, i) => a && (a.rotation.x = (i ? -sw : sw) * .8))
    g.current!.position.set(w.x, w.y + (w.moving ? Math.abs(Math.cos(phase.current)) * .06 : 0), .95)
    g.current!.rotation.y = THREE.MathUtils.damp(g.current!.rotation.y, dir ? dir * Math.PI / 2 : .35, 12, dt)
    if (w.riding) cab.current!.position.y = w.y
    else if (needRide) cab.current!.position.y = THREE.MathUtils.damp(cab.current!.position.y, w.y, 14, dt)
  })
  const skin = '#a86f4c', navy = '#2b4590'
  return <>
    <group ref={cab} position={[SHAFT, 0, 0]}>
      <mesh position={[0, .03, 0]}><boxGeometry args={[2.1, .1, 2.4]} />{std('#aebac3', { metalness: .6 })}</mesh><mesh position={[0, 3.2, 0]}><boxGeometry args={[2.1, .1, 2.4]} />{std('#aebac3', { metalness: .6 })}</mesh>
      <mesh position={[0, 3.12, 0]}><boxGeometry args={[1.5, .03, 1.5]} />{glow('#fff4d6', 1.1)}</mesh>
      <mesh position={[0, 1.6, -1.15]}><boxGeometry args={[2.1, 3.1, .06]} />{std('#566571')}</mesh>
    </group>
    <group ref={g} scale={1.12}>
      {[-.13, .13].map((x, i) => <group key={x} ref={r => { legs.current[i] = r }} position={[x, .82, 0]}><mesh position={[0, -.36, 0]}><capsuleGeometry args={[.1, .52, 6, 12]} />{std('#8e98a3')}</mesh><RoundedBox args={[.19, .13, .34]} radius={.05} position={[0, -.75, .06]}>{std('#ffffff')}</RoundedBox></group>)}
      <RoundedBox args={[.56, .72, .34]} radius={.14} position={[0, 1.14, 0]}>{std(navy)}</RoundedBox>
      <mesh position={[0, 1.47, .06]}><cylinderGeometry args={[.13, .19, .13, 16]} />{std('#6f9ad8')}</mesh>
      <mesh position={[.1, 1.1, .185]}><boxGeometry args={[.15, .2, .02]} />{glow(FIBER, 1.1)}</mesh>
      {[-.35, .35].map((x, i) => <group key={x} ref={r => { arms.current[i] = r }} position={[x, 1.4, 0]}><mesh position={[0, -.25, 0]}><capsuleGeometry args={[.082, .4, 6, 12]} />{std(navy)}</mesh><mesh position={[0, -.56, 0]}><sphereGeometry args={[.085, 14, 12]} />{std(skin)}</mesh></group>)}
      <mesh position={[0, 1.74, 0]} scale={[.92, 1.06, .95]}><sphereGeometry args={[.235, 28, 22]} />{std(skin)}</mesh>
      <mesh position={[0, 1.81, -.035]} scale={[1, .95, 1]}><sphereGeometry args={[.25, 28, 18, 0, Math.PI * 2, 0, Math.PI / 1.95]} />{std('#17120f', { roughness: .9 })}</mesh>
      <mesh position={[0, 1.655, .04]} scale={[.9, .62, .93]}><sphereGeometry args={[.226, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />{std('#2a1d16', { roughness: .9 })}</mesh>
      {[-.08, .08].map(x => <mesh key={x} position={[x, 1.76, .215]}><sphereGeometry args={[.026, 10, 10]} />{std('#0d0d10')}</mesh>)}
    </group>
  </>
}

/** Screen edges covered by text or controls, in pixels. The camera frames its subject in what is left. */
function covered(w: number, h: number, floor: number, open: boolean) {
  if (w <= 900) return { l: 0, r: 0, t: 64, b: 60 + (open ? h * (floor ? .5 : .42) : 0) }
  return floor ? { l: 84, r: open ? Math.min(560, w * .45) + 24 : 0, t: 0, b: 0 } : { l: w * .48, r: 0, t: 0, b: 0 }
}

function Rig({ me, floor, power, open }: { me: React.MutableRefObject<Walker>; floor: number; power: Power; open: boolean }) {
  const { camera, size, gl, scene, setDpr, viewport: { dpr } } = useThree()
  const lamp = useRef<THREE.PointLight>(null), at = useRef({ x: 0, y: 15, d: 90 }), ptr = useRef({ x: 0, y: 0 }), still = useMemo(reduced, [])
  const fx = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(2, 2, { samples: 2, type: THREE.HalfFloatType })
    const c = new EffectComposer(gl, target), bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), .42, .5, 1), full = bloom.setSize.bind(bloom)
    bloom.setSize = (w, h) => full(w / 2.5, h / 2.5) // glow is soft, so a small buffer looks the same
    c.addPass(new RenderPass(scene, camera)); c.addPass(bloom); c.addPass(new OutputPass()); return c
  }, [gl, scene, camera])
  useEffect(() => { fx.setPixelRatio(gl.getPixelRatio()); fx.setSize(size.width, size.height) }, [fx, size, gl, dpr])
  // If frames run slow for a while, draw fewer pixels. Long gaps mean a background tab, so they don't count.
  const pace = useRef({ n: 0, t: 0 })
  useFrame((_, dt) => {
    const p = pace.current; if (dt > .15) return
    p.n++; p.t += dt; if (p.n < 60) return
    if (p.t / p.n > .026 && dpr > .8) setDpr(Math.max(.8, dpr * .8)); p.n = p.t = 0
  })
  useEffect(() => () => fx.dispose(), [fx])
  useEffect(() => { const f = (e: PointerEvent) => { ptr.current = { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5 } }; addEventListener('pointermove', f); return () => removeEventListener('pointermove', f) }, [])
  useFrame((_, dt) => {
    const w = me.current, a = at.current, k = 2 * Math.tan(THREE.MathUtils.degToRad(14)), W = size.width, H = size.height
    const far = floor === 0, p = covered(W, H, floor, open), fw = W - p.l - p.r, fh = H - p.t - p.b
    const u = far ? Math.max(40 / fh, 31 / fw) : Math.max(8.6 / Math.max(fh, H * .5), 7 / fw) // world units per pixel
    const half = fw * u / 2, lo = -12.8 + half, hi = 10 - half
    const cx = far ? .6 : lo < hi ? THREE.MathUtils.clamp(w.x, lo, hi) : -1.4, cy = far ? floors.length * FH / 2 - .9 : w.y + 2.2
    const gx = cx - (p.l - p.r) / 2 * u, gy = cy + (p.t - p.b) / 2 * u, gd = H * u / k
    const s = still ? 1 : 0, damp = (p: number, q: number, l: number) => s ? q : THREE.MathUtils.damp(p, q, l, Math.min(dt, .1))
    a.x = damp(a.x, gx, 4); a.y = damp(a.y, gy, w.riding ? 9 : 4); a.d = damp(a.d, gd, 2.6)
    const px = still ? 0 : ptr.current.x, py = still ? 0 : ptr.current.y
    camera.position.set(a.x + a.d * (.16 + px * .12), a.y + a.d * (.1 - py * .06), a.d); camera.lookAt(a.x, a.y, 0)
    lamp.current!.position.set(w.x + 1, w.y + 2.6, 7)
  }, -1)
  useFrame(() => fx.render(), 1)
  const dim = power === 'battery' ? .28 : power === 'generator' ? .8 : 1
  return <>
    <color attach="background" args={['#101a6b']} />
    <hemisphereLight args={['#e6ecff', '#5a4fd0', 2.3 * dim]} /><directionalLight position={[9, 22, 26]} intensity={2 * dim} color="#fff4e2" />
    <pointLight ref={lamp} intensity={power === 'battery' ? 60 : 46} distance={15} color={power === 'battery' ? '#ff6a4d' : '#ffffff'} />
  </>
}

export default function World({ floor, station, power, open, go }: { floor: number; station: number; power: Power; open: boolean; go: (f: number, s?: number) => void }) {
  const me = useRef<Walker>({ x: SHAFT + 6, y: floor * FH, moving: false, riding: false }), tags = useRef<(HTMLElement | null)[]>([])
  const [seen, setSeen] = useState(true), box = useRef<HTMLDivElement>(null)
  useEffect(() => { const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting)); io.observe(box.current!); return () => io.disconnect() }, [])
  // In the lobby the labels name the floors; elsewhere they name the stations on this floor.
  const labels = floor === 0 ? floors.slice(1).map((f, i) => ({ key: f.id, text: f.name, x: R + 2.9, side: true, y: (i + 1) * FH + 2, on: false, pick: () => go(i + 1) }))
    : floors[floor].stations.map((s, i) => ({ key: floors[floor].id + s.id, text: s.short, x: stationX(floor, i), y: floor * FH + 3.24 + (floors[floor].stations.length > 5 && i % 2 ? .62 : 0), on: i === station, pick: () => go(floor, i) }))
  return <div ref={box} className="world">
    <Canvas flat dpr={[1, 1.25]} frameloop={seen ? 'always' : 'never'} camera={{ fov: 28, near: 1, far: 260, position: [10, 25, 90] }}>
      <Rig me={me} floor={floor} power={power} open={open} />
      <Sky /><Shell power={power} current={floor} /><Racks /><Fiber /><Lobby />
      {floors.map((f, i) => f.id === 'ai' ? <Pipes key={i} i={i} /> : f.id === 'ops' ? <Ops key={i} i={i} power={power} /> : f.id === 'uplink' ? <Roof key={i} y={i * FH} power={power} /> : null)}
      {floors.map((f, i) => f.racks && f.stations.map((s, j) => {
        const on = i === floor && j === station
        return <group key={f.id + s.id} position={[stationX(i, j), i * FH, -.88]}>
          <mesh position={[0, 2.92, 0]}><boxGeometry args={[1.16, .1, .12]} />{glow(on ? '#ffffff' : f.color, on ? 1.8 : 1.2)}</mesh>
          {on && [-.62, .62].map(x => <mesh key={x} position={[x, 1.48, 0]}><boxGeometry args={[.05, 2.9, .1]} />{glow('#ffffff', 1.5)}</mesh>)}
          <mesh position={[0, 1.5, .1]} onClick={e => { e.stopPropagation(); go(i, j) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}><boxGeometry args={[1.24, 3, .3]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </group>
      }))}
      <Person floor={floor} station={station} me={me} />
      <Labels labels={labels} tags={tags} />
    </Canvas>
    {labels.map((l, i) => <button key={l.key} ref={b => { tags.current[i] = b }} className={l.on ? 'tag on' : 'tag'} onClick={l.pick}>{l.text}</button>)}
  </div>
}

function Labels({ labels, tags }: { labels: { x: number; y: number; side?: boolean }[]; tags: React.MutableRefObject<(HTMLElement | null)[]> }) {
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => labels.forEach((l, i) => {
    const el = tags.current[i]; if (!el) return
    v.set(l.x + (l.side && size.width <= 900 ? 3.1 : 0), l.y, -.4).project(camera)
    el.style.transform = `translate(${(v.x + 1) / 2 * size.width}px, ${(1 - v.y) / 2 * size.height}px) translate(-50%, -50%)`; el.style.visibility = 'visible'
  }))
  return null
}
