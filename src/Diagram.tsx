import { useEffect, useMemo, useRef, useState } from 'react'
import { kindName, type Project } from './data'

const W = 154, H = 60, GX = 200, GY = 104
type P = { x: number; y: number }

/** Polyline between two nodes. Data flows down the board; bends sit halfway between rows. */
function route(a: P, b: P): P[] {
  if (a.x === b.x || a.y === b.y) return [a, b]
  const [t, u] = a.y < b.y ? [a, b] : [b, a]
  const mid = u.y - GY / 2
  const pts = [t, { x: t.x, y: mid }, { x: u.x, y: mid }, u]
  return a.y < b.y ? pts : pts.reverse()
}
const toD = (pts: P[]) => pts.map((p, i) => {
  if (i === 0) return `M${p.x} ${p.y}`
  const n = pts[i + 1]
  if (!n) return `L${p.x} ${p.y}`
  const q = pts[i - 1], k = 14
  const inX = p.x - Math.sign(p.x - q.x) * k, inY = p.y - Math.sign(p.y - q.y) * k
  const outX = p.x + Math.sign(n.x - p.x) * k, outY = p.y + Math.sign(n.y - p.y) * k
  return `L${inX} ${inY}Q${p.x} ${p.y} ${outX} ${outY}`
}).join('')

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Diagram({ project }: { project: Pick<Project, 'name' | 'nodes' | 'edges' | 'flows'> }) {
  const [flow, setFlow] = useState(0)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const car = useRef<SVGGElement>(null)
  const track = useRef<SVGPathElement>(null)
  const board = useRef<HTMLDivElement>(null)

  const pos = useMemo(() => Object.fromEntries(project.nodes.map(n => [n.id, { x: 88 + n.r * GX, y: 40 + n.c * GY }])), [project])
  const cols = Math.max(...project.nodes.map(n => n.c)), rows = Math.max(...project.nodes.map(n => n.r))
  const vw = 176 + rows * GX, vh = 82 + cols * GY

  const edges = useMemo(() => {
    const m = new Map<string, [string, string]>()
    const add = (a: string, b: string) => m.set([a, b].sort().join('|'), [a, b])
    project.edges?.forEach(([a, b]) => add(a, b))
    project.flows.forEach(f => f.steps.forEach(s => s.path.slice(1).forEach((b, i) => add(s.path[i], b))))
    return [...m.entries()]
  }, [project])

  const steps = project.flows[flow].steps
  const cur = steps[step]
  const d = toD(cur.path.slice(1).flatMap((b, i) => { const r = route(pos[cur.path[i]], pos[b]); return i ? r.slice(1) : r }))
  const live = new Set(cur.path)

  // The car drives the active path. When playing, arriving starts the next step after a reading pause.
  useEffect(() => {
    const p = track.current!, g = car.current!
    const total = p.getTotalLength(), still = reduced()
    // Stop in the gap before the destination block, so the car never hides a label.
    const last = p.getPointAtLength(total), prior = p.getPointAtLength(total - 4)
    const len = total - (Math.abs(last.x - prior.x) > Math.abs(last.y - prior.y) ? W / 2 + 22 : H / 2 + 24)
    let raf = 0, timer = 0
    const place = (t: number) => {
      const a = p.getPointAtLength(len * t), b = p.getPointAtLength(Math.min(len, len * t + 1)), z = p.getPointAtLength(Math.max(0, len * t - 1))
      const deg = Math.atan2(b.y - z.y, b.x - z.x) * 180 / Math.PI
      g.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${deg})`)
    }
    const next = () => { if (playing) timer = window.setTimeout(() => step < steps.length - 1 ? setStep(step + 1) : setPlaying(false), 1100 + cur.text.length * 24) }
    if (still) { place(1); next() } else {
      const t0 = performance.now(), ms = 500 + len * 2.6
      const tick = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - t0) / ms))
        place(t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)
        if (t < 1) raf = requestAnimationFrame(tick); else next()
      }
      place(0); raf = requestAnimationFrame(tick)
    }
    return () => { cancelAnimationFrame(raf); clearTimeout(timer) }
  }, [d, playing, step, steps, cur])

  // On narrow screens the board scrolls sideways; keep the active blocks in view.
  useEffect(() => {
    const b = board.current!, svg = b.querySelector('svg')!
    if (b.scrollWidth <= b.clientWidth) return
    const xs = cur.path.map(id => pos[id].x), end = xs[xs.length - 1], from = xs[xs.length - 2]
    const mid = (end + from) / 2 / vw * svg.clientWidth + 20
    b.scrollTo({ left: mid - b.clientWidth / 2, behavior: reduced() ? 'auto' : 'smooth' })
  }, [cur, pos, vw])

  const go = (i: number) => { setPlaying(false); setPicked(null); setStep(i) }
  const info = project.nodes.find(n => n.id === picked)

  return (
    <div className="diagram">
      {project.flows.length > 1 && (
        <div className="flows" role="group" aria-label="Choose a path to follow">
          {project.flows.map((f, i) => <button key={f.name} aria-pressed={i === flow} onClick={() => { setFlow(i); go(0) }}>{f.name}</button>)}
        </div>
      )}
      <div className="board" ref={board} tabIndex={0} role="region" aria-label={`${project.name} architecture diagram`}>
        <svg viewBox={`0 0 ${vw} ${vh}`} style={{ minWidth: vw * .8 }}>
          {edges.map(([k, [a, b]]) => {
            const dashed = [a, b].some(id => project.nodes.find(n => n.id === id)?.planned)
            return <path key={k} d={toD(route(pos[a], pos[b]))} className={dashed ? 'edge planned' : 'edge'} />
          })}
          <path ref={track} d={d} className="track" />
          <g ref={car} className="car" aria-hidden="true">
            <rect className="halo" x={-17} y={-11} width={34} height={22} rx={11} /><rect x={-12} y={-6} width={24} height={12} rx={6} />
          </g>
          {project.nodes.map(n => {
            const p = pos[n.id]
            const pick = () => { setPlaying(false); setPicked(picked === n.id ? null : n.id) }
            return (
              <g key={n.id} transform={`translate(${p.x - W / 2} ${p.y - H / 2})`} role="button" tabIndex={0} aria-pressed={picked === n.id}
                aria-label={`${n.label}. ${kindName[n.kind]}. ${n.sub}`}
                className={`node ${n.kind}${live.has(n.id) ? ' live' : ''}${n.planned ? ' planned' : ''}${picked === n.id ? ' picked' : ''}`}
                onClick={pick} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick() } }}>
                <rect className="shade" y={5} width={W} height={H} rx={10} />
                <rect className="face" width={W} height={H} rx={10} />
                <text x={W / 2} y={29} className="nl">{n.label}</text>
                <text x={W / 2} y={48} className="ns">{n.sub}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="player">
        <button className="play" onClick={() => { setPicked(null); if (playing) setPlaying(false); else { if (step === steps.length - 1) setStep(0); setPlaying(true) } }}>
          {playing ? 'Pause' : 'Send a packet'}
        </button>
        <div className="caption" aria-live={playing ? 'off' : 'polite'}>
          {info ? <p><b>{info.label}</b> <span className="kind">{kindName[info.kind]}</span><br />{info.about}</p>
            : <p><b>Step {step + 1} of {steps.length}</b><br />{cur.text}</p>}
        </div>
        <div className="nudge">
          <button onClick={() => go(Math.max(0, step - 1))} disabled={!step}>Back</button>
          <button onClick={() => go(Math.min(steps.length - 1, step + 1))} disabled={step === steps.length - 1}>Next</button>
        </div>
      </div>
    </div>
  )
}
