import { projects, roles } from './data'

export type Floor = { id: string; n: string; name: string; color: string; racks?: boolean; stations: { id: string; short: string }[] }
export const systems = projects.filter(p => p.id !== 'guiden')
export const guiden = projects.find(p => p.id === 'guiden')!

/** Ground floor first. The order here is the order in the building. */
export const floors: Floor[] = [
  { id: 'lobby', n: 'G', name: 'Lobby', color: '#ffc83d', stations: [{ id: 'desk', short: 'Front desk' }] },
  { id: 'experience', n: '1', name: 'Experience', color: '#3fc1ff', racks: true, stations: roles.map(r => ({ id: r.id, short: r.short })) },
  { id: 'systems', n: '2', name: 'Projects', color: '#25e3a2', racks: true, stations: systems.map(p => ({ id: p.id, short: p.short })) },
  { id: 'ai', n: '3', name: 'AI lab', color: '#b58cff', racks: true, stations: [{ id: 'guiden', short: 'Guiden' }, { id: 'context', short: 'Context window' }] },
  { id: 'network', n: '4', name: 'Network', color: '#ff9838', racks: true, stations: [{ id: 'latency', short: 'Live latency' }, { id: 'layers', short: 'Packet layers' }] },
  { id: 'ops', n: '5', name: 'Operations', color: '#ff74ad', stations: [{ id: 'skills', short: 'Skills' }, { id: 'more', short: 'Other builds' }, { id: 'credentials', short: 'Credentials' }] },
  { id: 'uplink', n: 'R', name: 'Rooftop', color: '#ffe14d', stations: [{ id: 'contact', short: 'Contact' }] },
]
