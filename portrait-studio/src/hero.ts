import './style.css'
import './hero.css'
import { Portrait } from './portrait'
import { bundledPortrait, defaults } from './settings'

const hero = document.querySelector<HTMLElement>('.portrait-hero')!
const viewport = hero.querySelector<HTMLElement>('#portrait')!

new Portrait(viewport, bundledPortrait, {
  ...defaults,
  background: '#e9e4e2',
  horizontal: 12,
  depth: 45,
  blink: false,
  breathing: false,
  click: false,
}, undefined, hero)
