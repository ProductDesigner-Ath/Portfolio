export const defaults = {
  horizontal: 16, vertical: 3, smoothing: 88, depth: 65, perspective: 50,
  eyes: 35, blinkRate: 1, breath: 25, distance: 1, scale: 1, speed: 1,
  background: '#e9e7e6', quality: 'High',
  headTracking: true, eyeTracking: true, blink: true, breathing: true,
  hover: true, click: true, depthView: false, wireframe: false, compare: false,
}

export type Settings = typeof defaults
export type Eye = readonly [number, number, number, number]
export interface PortraitSource {
  image: string
  map: string
  aspect: number
  eyes: readonly [Eye, Eye]
  extracted?: boolean
  cutout?: string
}

export const bundledPortrait: PortraitSource = {
  image: './assets/portrait-wide.webp',
  map: './assets/depth-hero.webp',
  aspect: 1,
  eyes: [[.409, .596, .049, .017], [.572, .596, .049, .017]],
  extracted: true,
  cutout: './assets/cutout-wide.webp',
}
