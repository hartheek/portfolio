import { useEffect, useMemo, useState } from 'react'
import { reduced } from './Diagram'

const ms = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)} ms`

/** Real timings from the visitor's own browser. Nothing here is simulated. */
export function Latency() {
  const [nav, setNav] = useState<PerformanceNavigationTiming | null>(null)
  const [runs, setRuns] = useState<(number | null)[]>([])
  const [busy, setBusy] = useState(false)
  useEffect(() => { const f = () => setNav(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming ?? null); const t = setTimeout(f, 300); return () => clearTimeout(t) }, [])
  const probe = async () => {
    setBusy(true); setRuns([]); const out: (number | null)[] = []
    for (let i = 0; i < 12; i++) {
      dispatchEvent(new Event('probe'))
      const t = performance.now()
      try { const r = await fetch(`./favicon.svg?p=${i}-${Date.now()}`, { cache: 'no-store' }); await r.arrayBuffer(); out.push(r.ok ? performance.now() - t : null) } catch { out.push(null) }
      setRuns([...out]); await new Promise(r => setTimeout(r, reduced() ? 60 : 220))
    }
    setBusy(false)
  }
  const ok = runs.filter((r): r is number => r !== null), sorted = [...ok].sort((a, b) => a - b), max = Math.max(1, ...ok)
  const median = sorted.length ? (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2 : 0
  const jitter = ok.length > 1 ? ok.slice(1).reduce((s, v, i) => s + Math.abs(v - ok[i]), 0) / (ok.length - 1) : 0
  const tls = nav && nav.secureConnectionStart > 0 ? nav.connectEnd - nav.secureConnectionStart : 0
  const phases: [string, number, string][] = nav ? [
    ['DNS lookup', nav.domainLookupEnd - nav.domainLookupStart, 'Name to IP address'],
    ['TCP connect', nav.connectEnd - nav.connectStart - tls, 'Handshake, one round trip'],
    ['TLS setup', tls, 'Keys and certificate'],
    ['Server wait', nav.responseStart - nav.requestStart, 'Request sent to first byte'],
    ['Download', nav.responseEnd - nav.responseStart, 'First byte to last'],
  ] : []
  const total = Math.max(1, phases.reduce((s, p) => s + p[1], 0)); let at = 0
  return <>
    <h3>How this page reached you</h3>
    <p>Measured by your browser when you opened the site. A phase reads zero when the connection was reused or cached.</p>
    <div className="fall">{phases.map(([n, v, d]) => { const left = at / total * 100; at += v; return <div key={n}><span><b>{n}</b>{d}</span><i><em style={{ left: `${left}%`, width: `max(3px, ${v / total * 100}%)` }} /></i><b>{ms(v)}</b></div> })}</div>
    {nav?.nextHopProtocol && <p className="note">Protocol: <b>{{ h2: 'HTTP/2', h3: 'HTTP/3 over QUIC', 'http/1.1': 'HTTP/1.1' }[nav.nextHopProtocol] ?? nav.nextHopProtocol}</b></p>}
    <h3>Send twelve requests</h3>
    <p>Each one goes to the server and back, uncached. Watch the raceway above the racks as they leave.</p>
    <button className="btn" onClick={probe} disabled={busy}>{busy ? `Sending ${runs.length + 1 > 12 ? 12 : runs.length + 1} of 12` : runs.length ? 'Run it again' : 'Measure latency'}</button>
    <div className="probes" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => { const r = runs[i]; return <span key={i} className={r === null ? 'lost' : ''} style={{ height: r ? `${Math.max(6, r / max * 100)}%` : r === null ? '100%' : '3px' }} /> })}</div>
    <dl className="figures"><div><dt>{ok.length ? ms(median) : '0 ms'}</dt><dd>median round trip</dd></div><div><dt>{ok.length ? ms(jitter) : '0 ms'}</dt><dd>jitter</dd></div><div><dt>{runs.length - ok.length}</dt><dd>failed</dd></div></dl>
  </>
}

const wrap = [
  { id: 'eth', n: 'Ethernet frame', b: '18 bytes', d: 'Moves the packet one hop. 14 bytes carry the destination MAC, source MAC and type. A 4-byte checksum at the end catches corruption on the wire.' },
  { id: 'ip', n: 'IPv4 packet', b: '20 bytes', d: 'Carries it across networks. Source and destination addresses, a time-to-live that stops routing loops, and the protocol number for what is inside.' },
  { id: 'tcp', n: 'TCP segment', b: '20 bytes', d: 'Makes delivery reliable. Ports pick the application, sequence numbers restore order, and the window controls how much can be in flight.' },
  { id: 'tls', n: 'TLS 1.3 record', b: '22 bytes', d: 'Encrypts and authenticates. A 5-byte header, a hidden content type and a 16-byte tag for each record of up to 16 KB.' },
  { id: 'data', n: 'Your data', b: '', d: 'The only part the application asked for. Everything around it is the cost of getting it there safely.' },
]
const size = (n: number) => n < 1024 ? `${n} bytes` : n < 1048576 ? `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB` : '1 MB'

export function Layers() {
  const [pick, setPick] = useState('ip'), [e, setE] = useState(8)
  const n = Math.round(2 ** e)
  const c = useMemo(() => { const rec = Math.ceil(n / 16384), stream = n + rec * 22, seg = Math.ceil(stream / 1460); return { seg, wire: stream + seg * 58, stream } }, [n])
  const useful = n / c.wire * 100, info = wrap.find(w => w.id === pick)!
  const nest = (i: number): React.ReactNode => { const w = wrap[i]; return <div className={`layer ${w.id}${pick === w.id ? ' on' : ''}`}><button aria-pressed={pick === w.id} onClick={() => setPick(w.id)}><b>{w.n}</b><span>{w.b || size(n)}</span></button>{i < 4 && nest(i + 1)}</div> }
  return <>
    <h3>Open up a packet</h3>
    <p>Each layer wraps the one inside it. Select a layer to see what it adds and why.</p>
    <div className="layers">{nest(0)}</div>
    <p className="explain" aria-live="polite"><b>{info.n}.</b> {info.d}</p>
    <h3>What the wrapping costs</h3>
    <label className="slide">Message size: <b>{size(n)}</b><input id="payload" type="range" min={0} max={20} step={.25} value={e} onChange={x => setE(+x.target.value)} /></label>
    <div className="eff"><em style={{ width: `${useful}%` }} /></div>
    <dl className="figures"><div><dt>{useful < 10 ? useful.toFixed(1) : Math.round(useful)}%</dt><dd>of bytes are your data</dd></div><div><dt>{c.seg.toLocaleString()}</dt><dd>{c.seg === 1 ? 'packet' : 'packets'}</dd></div><div><dt>{(c.wire - n).toLocaleString()}</dt><dd>bytes of overhead</dd></div></dl>
    <p className="note">Assumes a 1,500-byte MTU, IPv4 and TCP without options, and TLS 1.3. Small messages are mostly headers, which is why chatty APIs feel slow.</p>
  </>
}

/** Guiden sends the 16 latest messages. This compares that with resending the whole chat. */
export function Context() {
  const [turns, setTurns] = useState(30), CAP = 16
  const bars = Array.from({ length: turns }, (_, i) => ({ full: i * 2 + 1, cap: Math.min(i * 2 + 1, CAP) }))
  const full = bars.reduce((s, b) => s + b.full, 0), cap = bars.reduce((s, b) => s + b.cap, 0), max = 119
  return <>
    <h3>Why the context window is capped</h3>
    <p>A model has no memory, so every turn resends the conversation. Send all of it and the total grows with the square of the chat’s length. Guiden’s tutor sends only the 16 most recent messages.</p>
    <label className="slide">Student turns: <b>{turns}</b><input id="turns" type="range" min={4} max={60} value={turns} onChange={e => setTurns(+e.target.value)} /></label>
    <div className="ctx" role="img" aria-label={`Messages sent on each of ${turns} turns, whole chat compared with capped`}>{bars.map((b, i) => <span key={i}><i style={{ height: `${b.full / max * 100}%` }} /><em style={{ height: `${b.cap / max * 100}%` }} /></span>)}</div>
    <p className="legend"><span className="lf">Whole chat resent</span><span className="lc">Guiden, capped at 16</span></p>
    <dl className="figures"><div><dt>{full.toLocaleString()}</dt><dd>messages sent uncapped</dd></div><div><dt>{cap.toLocaleString()}</dt><dd>messages sent by Guiden</dd></div><div><dt>{Math.round((1 - cap / full) * 100)}%</dt><dd>fewer to process</dd></div></dl>
    <p className="note">Counts messages, not tokens. Speaking interviews use a tighter cap of 10.</p>
  </>
}
