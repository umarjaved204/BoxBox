import type { Driver } from '../engine/types'

/** Decoration only, because the team name is always shown too. Light enough to see on the dark panels. */
export const teamColors: Record<string, string> = {
  Northgate: '#4a6fd4',
  Solara: '#c3c8cf',
  Kestrel: '#58e04a',
  Ironvale: '#2e9e6b',
  Halcyon: '#ff7ac8',
  Redfern: '#e8303a',
  Tidewater: '#27d3c0',
  Copperline: '#ff8a1f',
  Bluestone: '#2f9bff',
  Larkspur: '#a9c4ff',
}

/** In grid order. All names and teams are fictional. */
export const drivers: Driver[] = [
  { id: 1, name: 'Milo Varga', team: 'Northgate', pace: 0, wearLimit: 1.2, startCompound: 'soft' },
  { id: 2, name: 'Elin Stroud', team: 'Solara', pace: 0.05, wearLimit: 1.1, startCompound: 'medium' },
  { id: 3, name: 'Tomas Okeke', team: 'Northgate', pace: 0.12, wearLimit: 1.3, startCompound: 'soft' },
  { id: 4, name: 'Ines Calder', team: 'Kestrel', pace: 0.16, wearLimit: 1.25, startCompound: 'soft' },
  { id: 5, name: 'Jonas Petrak', team: 'Solara', pace: 0.22, wearLimit: 1, startCompound: 'medium' },
  { id: 6, name: 'Priya Lindqvist', team: 'Ironvale', pace: 0.28, wearLimit: 1.15, startCompound: 'soft' },
  { id: 7, name: 'Rafe Moreau', team: 'Kestrel', pace: 0.34, wearLimit: 1.35, startCompound: 'medium' },
  { id: 8, name: 'Saoirse Kane', team: 'Halcyon', pace: 0.4, wearLimit: 1.2, startCompound: 'hard' },
  { id: 9, name: 'Dario Felling', team: 'Ironvale', pace: 0.47, wearLimit: 1.05, startCompound: 'soft' },
  { id: 10, name: 'Noor Haddix', team: 'Redfern', pace: 0.52, wearLimit: 1.3, startCompound: 'medium' },
  { id: 11, name: 'Anton Brisk', team: 'Halcyon', pace: 0.58, wearLimit: 1.1, startCompound: 'medium' },
  { id: 12, name: 'Keiko Marlow', team: 'Tidewater', pace: 0.64, wearLimit: 1.4, startCompound: 'soft' },
  { id: 13, name: 'Luca Ferrand', team: 'Redfern', pace: 0.7, wearLimit: 1.25, startCompound: 'hard' },
  { id: 14, name: 'Zola Whitlock', team: 'Copperline', pace: 0.76, wearLimit: 1, startCompound: 'medium' },
  { id: 15, name: 'Emil Tarrant', team: 'Tidewater', pace: 0.83, wearLimit: 1.15, startCompound: 'soft' },
  { id: 16, name: 'Carmen Ashdown', team: 'Bluestone', pace: 0.9, wearLimit: 1.35, startCompound: 'medium' },
  { id: 17, name: 'Oskar Nyberg', team: 'Copperline', pace: 0.96, wearLimit: 1.2, startCompound: 'hard' },
  { id: 18, name: 'Talia Renwick', team: 'Larkspur', pace: 1.04, wearLimit: 1.05, startCompound: 'soft' },
  { id: 19, name: 'Hugo Castellan', team: 'Bluestone', pace: 1.12, wearLimit: 1.3, startCompound: 'medium' },
  { id: 20, name: 'Maren Dufay', team: 'Larkspur', pace: 1.2, wearLimit: 1.1, startCompound: 'hard' },
]
