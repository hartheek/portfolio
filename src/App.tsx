import type React from 'react'
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { badges, education, layers, more, projects, roles, type Project, type Role } from './data'
import { floors, guiden, systems } from './floors'
import Diagram from './Diagram'
import { Context, Latency, Layers } from './Net'
import type { Power } from './World'
const World = lazy(() => import('./World'))

/** If WebGL is unavailable, every floor still works from the panel. */
class Safe extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() { return this.state.bad ? <p className="nogl">The 3D building needs WebGL. Use the elevator buttons to visit each floor.</p> : this.props.children }
}
type Go = (f: number, s?: number) => void
const floorOf = (id: string) => floors.findIndex(f => f.id === id)
const read = (): [number, number] => {
  const [a, b] = location.hash.slice(1).split('/'), f = Math.max(0, floorOf(a))
  return [f, Math.max(0, floors[f].stations.findIndex(s => s.id === b))]
}

function Rack({ role }: { role: Role }) {
  const [open, setOpen] = useState(0)
  return <ol className="rack">{role.units.map((u, i) => <li key={u.t} className={open === i ? 'open' : ''}>
    <button aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}><span className="u" aria-hidden="true">U{role.units.length - i}</span><b>{u.t}</b><span className="leds" aria-hidden="true"><i /><i /><i /></span></button>
    {open === i && <p>{u.d}</p>}
  </li>)}</ol>
}

const RoleView = ({ role }: { role: Role }) => <>
  <h2>{role.org}</h2>
  <p className="meta">{role.place}. {role.when}.</p>
  <dl className="figures">{role.figures.map(([a, b]) => <div key={b}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
  <h3>What’s in this rack</h3>
  <Rack key={role.id} role={role} />
  <h3>How the pieces connect</h3>
  <Diagram key={role.id + 'd'} project={role.map} />
  <ul className="stack">{role.stack.map(s => <li key={s}>{s}</li>)}</ul>
</>

const ProjectView = ({ p }: { p: Project }) => <>
  <h2>{p.name}</h2>
  <p className="meta">{p.year}. {p.status}.{p.link && <> <a href={p.link.href} target="_blank" rel="noreferrer">{p.link.label}</a></>}</p>
  <p className="sum">{p.summary}</p><p>{p.problem}</p>
  <Diagram key={p.id} project={p} />
  <h3>Decisions that shaped it</h3>
  <dl className="decisions">{p.decisions.map(d => <div key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></div>)}</dl>
  <ul className="stack">{p.stack.map(s => <li key={s}>{s}</li>)}</ul>
</>

function Skills({ go }: { go: Go }) {
  const [tool, setTool] = useState('PostgreSQL')
  const uses = [...roles.map((r, i) => ({ name: r.org, stack: r.stack, f: floorOf('experience'), s: i })), ...systems.map((p, i) => ({ name: p.name, stack: p.stack, f: floorOf('systems'), s: i })), { name: guiden.name, stack: guiden.stack, f: floorOf('ai'), s: 0 }].filter(u => u.stack.includes(tool))
  return <>
    <h2>Tools, by layer</h2>
    <p className="lead">Select a tool to see where I used it, then walk there.</p>
    <div className="osi">{layers.map(l => <div key={l.name}><span>{l.name}</span><div>{l.tools.map(t => <button key={t} aria-pressed={t === tool} onClick={() => setTool(t)}>{t}</button>)}</div></div>)}</div>
    <div className="uses" aria-live="polite"><b>{tool}</b> was used in:<ul>{uses.map(u => <li key={u.name}><button onClick={() => go(u.f, u.s)}>{u.name}</button></li>)}</ul></div>
  </>
}

function Panel({ f, s, go }: { f: number; s: number; go: Go }) {
  const id = floors[f].id, st = floors[f].stations[s].id
  if (id === 'lobby') return <>
    <h1>I build data platforms and AI systems. Come and walk through them.</h1>
    <p className="lead">I’m Hartheek, based in St. Louis. My focus is where networks, AI and data centers meet, so I made my portfolio one.</p>
    <div className="cta"><button className="btn" onClick={() => go(1)}>Take the elevator up</button><button className="btn line" onClick={() => go(floors.length - 1)}>Contact me</button></div>
    <p className="note keys">Pick a floor on the building, or use your arrow keys.</p>
  </>
  if (id === 'experience') return <RoleView role={roles[s]} />
  if (id === 'systems') return <ProjectView p={systems[s]} />
  if (id === 'ai') return st === 'context' ? <><h2>Context window</h2><Context /></> : <>
    <ProjectView p={projects.find(p => p.id === 'guiden')!} />
    <h3>What a session looks like</h3>
    <figure><div className="chat">
      <p className="q">Solve 3/4 + 2/5 and explain each step.</p>
      <p className="s">I got 5/9.</p><p className="b">Is 5/9 more or less than 3/4? What does that tell you?</p>
      <p className="s">Less… but I added something, so it should be bigger.</p><p className="b">Good catch. Are quarters and fifths the same size of piece?</p>
      <p className="s">No. I need twentieths. 15/20 + 8/20 is 23/20!</p>
    </div><figcaption>An example conversation, written for this page. Guiden was a finalist in the Saint Louis University accelerator.</figcaption></figure>
  </>
  if (id === 'network') return <><h2>{st === 'latency' ? 'Live latency' : 'Packet layers'}</h2>{st === 'latency' ? <Latency /> : <Layers />}</>
  if (id === 'ops') return st === 'skills' ? <Skills go={go} /> : st === 'more' ? <><h2>Other builds</h2><ul className="more">{more.map(m => <li key={m.name}><h3>{m.name}</h3><p>{m.text}</p><p className="note">{m.tech}</p></li>)}</ul></> : <>
    <h2>Credentials</h2>
    {badges.length > 0 && <ul className="badges">{badges.map(b => <li key={b.href}><a href={b.href} target="_blank" rel="noreferrer">{b.image && <img src={b.image} alt="" />}<b>{b.title}</b><span>{b.issuer}, {b.date}</span><u>View certificate</u></a></li>)}</ul>}
    <ul className="more">{education.map(e => <li key={e.school}><h3>{e.degree}</h3><p>{e.school}</p>{e.note && <p className="note">{e.note}</p>}</li>)}</ul></>
  return <div className="contact"><img src="./hartheek.jpg" alt="Hartheek smiling, in a navy quarter-zip" width={560} height={620} />
    <div><h2>Open a connection</h2><p className="lead">If you’re working on networks, AI infrastructure or data platforms, I’d like to hear about it.</p>
      <div className="cta"><a className="btn" href="mailto:hartheekreddy@gmail.com">Email me</a><a className="btn line" href="https://www.linkedin.com/in/hartheek-reddy-katta/" target="_blank" rel="noreferrer">LinkedIn</a><a className="btn line" href="https://github.com/hartheek" target="_blank" rel="noreferrer">GitHub</a></div></div></div>
}

const powerText: Record<Power, string> = { mains: 'Utility power', battery: 'Utility lost. Running on UPS batteries', generator: 'Generator online. Load transferred' }

export default function App() {
  const [[f, s], set] = useState(read)
  const [power, setPower] = useState<Power>('mains')
  const [open, setOpen] = useState(true)
  const panel = useRef<HTMLElement>(null), first = useRef(true)
  const go = useCallback<Go>((nf, ns = 0) => { set([nf, ns]); setOpen(true); history.replaceState(null, '', nf ? `#${floors[nf].id}/${floors[nf].stations[ns].id}` : location.pathname + location.search) }, [])
  useEffect(() => {
    if (first.current) { first.current = false; return }
    panel.current!.scrollTo({ top: 0 })
  }, [f, s])
  useEffect(() => { const h = () => set(read()); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h) }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input, .board')) return
      const n = floors[f].stations.length
      if (e.key === 'Escape' && f > 0) return setOpen(false)
      if (e.key === 'ArrowUp' && f < floors.length - 1) go(f + 1); else if (e.key === 'ArrowDown' && f > 0) go(f - 1)
      else if (e.key === 'ArrowRight' && s < n - 1) go(f, s + 1); else if (e.key === 'ArrowLeft' && s > 0) go(f, s - 1); else return
      e.preventDefault()
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [f, s, go])
  useEffect(() => {
    if (power === 'mains') return
    const t = setTimeout(() => setPower(power === 'battery' ? 'generator' : 'mains'), power === 'battery' ? 4000 : 5000); return () => clearTimeout(t)
  }, [power])
  useEffect(() => { const b = panel.current!.querySelector<HTMLElement>('.stops [aria-pressed=true]'); if (b) b.parentElement!.scrollTo({ left: b.offsetLeft - innerWidth / 3 }) }, [f, s])
  const n = floors[f].stations.length
  return <div className={`site${f ? '' : ' home'}${open ? '' : ' shut'}`} style={{ '--accent': floors[f].color } as React.CSSProperties}>
    <div className="stage">
      <Safe><Suspense fallback={<p className="nogl">Powering up the building…</p>}><World floor={f} station={s} power={power} open={open} go={go} /></Suspense></Safe>
      <header><button className="me" onClick={() => go(0)}>Hartheek Reddy Katta</button>
        <button className={`power ${power}`} onClick={() => setPower('battery')} disabled={power !== 'mains'} aria-live="polite"><i />{power === 'mains' ? 'Cut the power' : powerText[power]}</button></header>
      <nav aria-label="Elevator">{floors.map((x, i) => ({ x, i })).reverse().map(({ x, i }) => <button key={x.id} aria-current={i === f ? 'page' : undefined} aria-label={`${x.name}, floor ${x.n}`} style={{ '--c': x.color } as React.CSSProperties} onClick={() => go(i)}><b>{x.n}</b><span>{x.name}</span></button>)}</nav>
    </div>
    {!open && <button className="btn reopen" autoFocus onClick={() => setOpen(true)}>Show {floors[f].stations[s].short}</button>}
    <main ref={panel} tabIndex={-1} inert={!open}>
      {f > 0 && <div className="walk"><div className="bar"><p>Floor {floors[f].n}, {floors[f].name}</p><button onClick={() => setOpen(false)}>Hide details</button></div><div className="stops">{floors[f].stations.map((x, i) => <button key={x.id} aria-pressed={i === s} onClick={() => go(f, i)}>{x.short}</button>)}</div></div>}
      <article key={f + '.' + s}><Panel f={f} s={s} go={go} /></article>
      {f > 0 && <footer>{s < n - 1 ? <button className="btn" onClick={() => go(f, s + 1)}>Walk to {floors[f].stations[s + 1].short}</button> : f < floors.length - 1 ? <button className="btn" onClick={() => go(f + 1)}>Ride up to {floors[f + 1].name}</button> : <button className="btn" onClick={() => go(0)}>Back to the lobby</button>}</footer>}
    </main>
  </div>
}
