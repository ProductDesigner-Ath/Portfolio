import { icon } from './icons'
import { type Settings } from './settings'

type NumericKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings]
type ToggleKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]
type Slider = [NumericKey, string, number, number, number, string]
type Toggle = [ToggleKey, string]

const tracking: Slider[] = [
  ['horizontal', 'Horizontal rotation', 0, 25, 1, '°'],
  ['vertical', 'Vertical rotation', 0, 12, 1, '°'],
  ['smoothing', 'Movement smoothing', 0, 98, 1, '%'],
  ['depth', 'Depth intensity', 0, 100, 1, '%'],
  ['perspective', 'Perspective strength', 0, 100, 1, '%'],
]
const animation: Slider[] = [
  ['eyes', 'Eye tracking intensity', 0, 100, 1, '%'],
  ['blinkRate', 'Blink frequency', .25, 3, .05, '×'],
  ['breath', 'Breathing intensity', 0, 100, 1, '%'],
  ['speed', 'Animation speed', .25, 2, .05, '×'],
]
const camera: Slider[] = [
  ['distance', 'Camera distance', .75, 1.6, .01, '×'],
  ['scale', 'Character scale', .6, 1.25, .01, '×'],
]
const switches: Toggle[] = [
  ['headTracking', 'Head tracking'], ['eyeTracking', 'Eye tracking'], ['blink', 'Blinking'],
  ['breathing', 'Breathing'], ['hover', 'Hover reactions'], ['click', 'Click reactions'],
]
const diagnostics: Toggle[] = [
  ['depthView', 'Depth map'], ['wireframe', 'Wireframe'], ['compare', 'Source image'],
]

const sliderMarkup = ([key, label, min, max, step, unit]: Slider) =>
  `<label class="range"><span>${label}</span><output for="${key}" data-unit="${unit}"></output><input type="range" id="${key}" name="${key}" min="${min}" max="${max}" step="${step}"></label>`
const switchMarkup = ([key, label]: Toggle) =>
  `<label class="switch"><span>${label}</span><input type="checkbox" name="${key}" role="switch"><i aria-hidden="true"></i></label>`

export function panelMarkup() {
  return `<div class="panel-header"><div class="panel-title">${icon('sliders', 19)}<h2>Controls</h2></div><button class="icon-button panel-collapse" type="button" aria-label="Hide controls" title="Hide controls">${icon('close', 16)}</button></div>
  <div class="panel-body">
    <div class="tabs" role="group" aria-label="Control groups">
      <button type="button" class="tab active" data-tab="motion" aria-pressed="true">Motion</button>
      <button type="button" class="tab" data-tab="scene" aria-pressed="false">Scene</button>
      <button type="button" class="tab" data-tab="debug" aria-pressed="false">Debug</button>
    </div>
    <form id="settings">
      <section data-content="motion">
        <h3>Head tracking</h3>
        <div class="ranges">${tracking.map(sliderMarkup).join('')}</div>
        <h3 class="section-divider">Behaviors</h3>
        <div class="switches">${switches.map(switchMarkup).join('')}</div>
      </section>
      <section data-content="scene" hidden>
        <h3>Camera &amp; rendering</h3>
        <div class="ranges">${camera.map(sliderMarkup).join('')}</div>
        <label class="field">Background color <input name="background" type="color"></label>
        <label class="field">Render quality <select name="quality"><option>High</option><option>Medium</option><option>Low</option></select></label>
        <h3 class="section-divider">Animation</h3>
        <div class="ranges">${animation.map(sliderMarkup).join('')}</div>
      </section>
      <section data-content="debug" hidden>
        <h3>Diagnostics</h3>
        <div class="switches">${diagnostics.map(switchMarkup).join('')}</div>
      </section>
    </form>
  </div>
  <div class="panel-footer"><button type="button" id="reset">${icon('reset', 16)} Reset defaults</button></div>`
}

export function bindPanel(
  panel: HTMLElement,
  get: () => Settings,
  change: (key: keyof Settings, value: Settings[keyof Settings]) => void,
) {
  const form = panel.querySelector<HTMLFormElement>('form')!
  form.addEventListener('input', event => {
    const input = event.target as HTMLInputElement
    const key = input.name as keyof Settings
    const original = get()[key]
    change(key, typeof original === 'boolean' ? input.checked : typeof original === 'number' ? Number(input.value) : input.value)
  })
  for (const tab of panel.querySelectorAll<HTMLButtonElement>('.tab')) {
    tab.addEventListener('click', () => {
      for (const other of panel.querySelectorAll<HTMLButtonElement>('.tab')) {
        other.classList.toggle('active', other === tab)
        other.setAttribute('aria-pressed', String(other === tab))
      }
      for (const section of panel.querySelectorAll<HTMLElement>('[data-content]')) {
        section.hidden = section.dataset.content !== tab.dataset.tab
      }
    })
  }
  return () => {
    const values = get()
    for (const [key, value] of Object.entries(values)) {
      const input = form.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement | null
      if (!input) continue
      if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = Boolean(value)
      else input.value = String(value)
      if (input instanceof HTMLInputElement && input.type === 'range') {
        const output = input.parentElement?.querySelector('output')
        if (output) output.value = `${value}${output.dataset.unit}`
        const progress = (Number(value) - Number(input.min)) / (Number(input.max) - Number(input.min))
        input.style.setProperty('--progress', `${progress * 100}%`)
      }
    }
  }
}
