import './hero.css'

const portrait = document.querySelector<HTMLElement>('.xray-portrait')!
const photo = portrait.querySelector('img')!
const canvas = portrait.querySelector('canvas')!
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const resolution = 768

async function mountReveal() {
  const xray = new Image()
  xray.src = `${import.meta.env.BASE_URL}assets/portrait-xray.webp`
  await Promise.all([xray.decode(), photo.decode()])

  const mask = document.createElement('canvas')
  canvas.width = canvas.height = mask.width = mask.height = resolution
  const output = canvas.getContext('2d')
  const brush = mask.getContext('2d')
  if (!output || !brush) return

  brush.drawImage(photo, 0, 0, resolution, resolution)
  const silhouette = brush.getImageData(0, 0, resolution, resolution).data

  let targetX = .5, targetY = .5, x = .5, y = .5
  let entered = 0, active = false, amount = 0, frame = 0, last = 0

  function render(now: number) {
    frame = 0
    const dt = last ? Math.min(50, now - last) : 16
    last = now
    const reduced = reducedMotion.matches
    const delay = reduced ? 0 : 90
    const target = active && now - entered >= delay ? 1 : 0
    const follow = reduced ? 1 : 1 - Math.exp(-dt / 125)
    x += (targetX - x) * follow
    y += (targetY - y) * follow
    amount += (target - amount) * (1 - Math.exp(-dt / (target ? 185 : 135)))

    output!.clearRect(0, 0, resolution, resolution)
    if (amount > .002) {
      brush!.clearRect(0, 0, resolution, resolution)
      brush!.save()
      brush!.scale(resolution, resolution)
      brush!.filter = 'blur(24px)'
      brush!.fillStyle = `rgba(255, 255, 255, ${Math.min(1, amount * 1.3)})`
      brush!.beginPath()
      const phase = reduced ? 0 : now / 1800
      const growth = .45 + .55 * amount
      const cx = x * .62 + .5 * .38
      const cy = y * .65 + .47 * .35
      for (let i = 0; i < 80; i++) {
        const angle = i / 80 * Math.PI * 2
        const ripple = 1 + .19 * Math.sin(3 * angle + phase) + .11 * Math.cos(5 * angle - phase * .75)
        const px = cx + Math.cos(angle) * .35 * growth * ripple
        const py = cy + Math.sin(angle) * .43 * growth * ripple
        if (i === 0) brush!.moveTo(px, py)
        else brush!.lineTo(px, py)
      }
      brush!.closePath()
      brush!.fill()
      brush!.restore()

      output!.drawImage(xray, 0, 0, resolution, resolution)
      output!.globalCompositeOperation = 'destination-in'
      output!.drawImage(mask, 0, 0)
      output!.drawImage(photo, 0, 0, resolution, resolution)
      output!.globalCompositeOperation = 'source-over'
    }

    if (active || amount > .002) frame = requestAnimationFrame(render)
    else last = 0
  }

  portrait.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return
    const bounds = portrait.getBoundingClientRect()
    targetX = (event.clientX - bounds.left) / bounds.width
    targetY = (event.clientY - bounds.top) / bounds.height
    const px = Math.min(resolution - 1, Math.max(0, Math.floor(targetX * resolution)))
    const py = Math.min(resolution - 1, Math.max(0, Math.floor(targetY * resolution)))
    const onPortrait = silhouette[(py * resolution + px) * 4 + 3] > 35
    if (onPortrait && !active) {
      entered = performance.now()
      if (amount < .02) { x = targetX; y = targetY }
      if (!frame) frame = requestAnimationFrame(render)
    }
    active = onPortrait
  })

  function leave() { active = false }
  portrait.addEventListener('pointerleave', leave)
  window.addEventListener('blur', leave)
}

void mountReveal().catch(() => { /* The static portrait remains visible if the overlay fails to load. */ })
