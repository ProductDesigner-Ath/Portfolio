import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './style.css'
import { icon } from './icons'
import { bindPanel, panelMarkup } from './panel'
import { Portrait } from './portrait'
import { bundledPortrait, defaults, type Settings } from './settings'

document.querySelector('#app')!.innerHTML = `
<header class="topbar">
  <div class="brand"><span class="brand-icon">${icon('cube', 20)}</span> Portrait Studio</div>
  <div class="header-actions">
    <button id="import" class="secondary" type="button">${icon('upload', 16)} <span>Import image</span></button>
    <input type="file" id="file" accept="image/*" hidden>
    <button id="controls" class="secondary" aria-controls="panel" aria-expanded="true" type="button">${icon('sliders', 17)} <span>Controls</span></button>
  </div>
</header>
<main>
  <div class="intro">
    <h1>Interactive Portrait<span>.</span></h1>
    <p>A depth-mapped character study with real-time motion.</p>
  </div>
  <div class="workspace">
    <section class="viewer" aria-label="Portrait viewport">
      <div class="viewer-header">
        <div class="view-tabs" role="group" aria-label="Viewport mode">
          <button type="button" data-view="live" title="Interactive view">${icon('eye', 16)} Live</button>
          <button type="button" data-view="depthView" title="Depth map">${icon('layers', 16)} Depth</button>
          <button type="button" data-view="wireframe" title="Mesh wireframe">${icon('grid', 15)} Mesh</button>
          <button type="button" data-view="compare" title="Compare source image">${icon('image', 16)} Source</button>
        </div>
        <button class="icon-button" id="fullscreen" type="button" title="Fullscreen" aria-label="Fullscreen">${icon('expand', 17)}</button>
      </div>
      <div id="stage">
        <div id="portrait" aria-label="Interactive portrait"></div>
        <div class="stage-overlay" aria-hidden="true">
          <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
        </div>
        <button class="stage-hint" id="interact" type="button">${icon('pointer', 14)} <span>Move your cursor to interact</span></button>
      </div>
      <div class="viewer-footer">
        <span class="engine"><i></i><span id="engine" role="status">Loading portrait</span></span>
        <span id="mode-label">Perspective camera</span>
      </div>
    </section>
    <aside id="panel" aria-label="Developer controls">${panelMarkup()}</aside>
  </div>
  <footer class="endnote"><span>Three.js <b>·</b> Depth Anything V2</span><button type="button" id="restore" hidden>${icon('reset', 14)} Restore sample</button><span>2.5D portrait playground</span></footer>
</main>
`

const $ = <T extends HTMLElement = HTMLElement>(query: string) => document.querySelector<T>(query)!
let settings = { ...defaults, quality: matchMedia('(pointer: coarse)').matches ? 'Medium' : defaults.quality }
const portrait = new Portrait($('#portrait'), bundledPortrait, settings, status => { $('#engine').textContent = status })
const viewKeys = ['depthView', 'wireframe', 'compare'] as const
let importedUrl: string | undefined
let importTicket = 0

function apply() {
  portrait.update(settings)
  refreshPanel()
  const selected = viewKeys.find(key => settings[key]) ?? 'live'
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-view]')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === selected))
  }
  $('#mode-label').textContent = {
    live: 'Perspective camera', depthView: 'Inverse depth', wireframe: 'Wireframe', compare: 'Source image',
  }[selected]
  $('#interact').hidden = selected !== 'live'
}

function setView(view: string) {
  for (const key of viewKeys) settings[key] = key === view
  apply()
}

function change(key: keyof Settings, value: Settings[keyof Settings]) {
  if (viewKeys.some(view => view === key)) {
    setView(value ? key : 'live')
  } else {
    settings = { ...settings, [key]: value }
    apply()
  }
}

const refreshPanel = bindPanel($('#panel'), () => settings, change)
$('#reset').addEventListener('click', () => {
  settings = { ...defaults }
  apply()
})
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-view]')) {
  button.addEventListener('click', () => setView(button.dataset.view ?? 'live'))
}
$('#interact').addEventListener('click', () => portrait.react())
if (matchMedia('(pointer: coarse)').matches) $('#interact span').textContent = 'Touch to interact'

function togglePanel(visible: boolean) {
  $('#panel').hidden = !visible
  $('.workspace').classList.toggle('wide', !visible)
  $('#controls').setAttribute('aria-expanded', String(visible))
}
$('#controls').addEventListener('click', () => togglePanel(Boolean($('#panel').hidden)))
$('.panel-collapse').addEventListener('click', () => {
  togglePanel(false)
  $('#controls').focus()
})

const viewer = $('.viewer')
const fullscreen = $('#fullscreen')
let expanded = false
function fullscreenLabel(active: boolean) {
  const label = active ? 'Exit fullscreen' : 'Fullscreen'
  fullscreen.setAttribute('aria-label', label)
  fullscreen.title = label
}
function expandFallback(active: boolean) {
  expanded = active
  viewer.classList.toggle('expanded', active)
  fullscreenLabel(active)
}
fullscreen.addEventListener('click', async () => {
  if (expanded) return expandFallback(false)
  if (document.fullscreenElement) return document.exitFullscreen()
  try {
    await viewer.requestFullscreen()
  } catch {
    expandFallback(true)
  }
})
document.addEventListener('fullscreenchange', () => fullscreenLabel(Boolean(document.fullscreenElement === viewer)))
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && expanded) expandFallback(false)
})

const file = $<HTMLInputElement>('#file')
$('#import').addEventListener('click', () => file.click())
file.addEventListener('change', async () => {
  const imageFile = file.files?.[0]
  file.value = ''
  if (!imageFile) return
  const ticket = ++importTicket
  const url = URL.createObjectURL(imageFile)
  const probe = new Image()
  probe.src = url
  try {
    await probe.decode()
  } catch {
    URL.revokeObjectURL(url)
    if (ticket === importTicket) $('#engine').textContent = 'Could not open image'
    return
  }
  if (ticket !== importTicket) return URL.revokeObjectURL(url)
  const previous = importedUrl
  importedUrl = url
  settings = { ...settings, compare: true, wireframe: false, depthView: false }
  await portrait.setSource({
    ...bundledPortrait, image: url, cutout: undefined, aspect: probe.naturalWidth / probe.naturalHeight,
    extracted: false, eyes: [[-1, -1, .001, .001], [-1, -1, .001, .001]],
  })
  if (previous) URL.revokeObjectURL(previous)
  if (ticket !== importTicket) return
  $('#restore').hidden = false
  apply()
  $('#engine').textContent = 'Imported source · sample depth'
})
$('#restore').addEventListener('click', async () => {
  const ticket = ++importTicket
  const previous = importedUrl
  importedUrl = undefined
  $('#restore').hidden = true
  setView('live')
  await portrait.setSource(bundledPortrait)
  if (previous) URL.revokeObjectURL(previous)
  if (ticket === importTicket) apply()
})

apply()
