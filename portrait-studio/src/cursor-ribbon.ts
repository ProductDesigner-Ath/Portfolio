const surface = document.querySelector<HTMLCanvasElement>('.cursor-ribbon')
if (surface) mountRibbon(surface)

type Point = { x: number; y: number }
type Sample = Point & { time: number }

function mountRibbon(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context) return
  const hero = canvas.parentElement!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const lifetime = 610
  const samples: Sample[] = []
  let pointer: Point | undefined
  let head: Point | undefined
  let width = 0, height = 0, frame = 0, last = 0

  const resize = new ResizeObserver(() => {
    width = hero.clientWidth
    height = hero.clientHeight
    const pixelRatio = Math.min(devicePixelRatio, 1.75)
    canvas.width = Math.round(width * pixelRatio)
    canvas.height = Math.round(height * pixelRatio)
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    samples.length = 0
    head = pointer = undefined
  })
  resize.observe(hero)

  function drawBand(ctx: CanvasRenderingContext2D, now: number, scale: number, offset: number, color: string) {
    const left: Point[] = [], right: Point[] = []
    const breadth = Math.min(150, Math.max(46, width * .086))
    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i]
      const before = samples[Math.max(i - 1, 0)]
      const after = samples[Math.min(i + 1, samples.length - 1)]
      const dx = after.x - before.x, dy = after.y - before.y
      const distance = Math.hypot(dx, dy) || 1
      const life = 1 - (now - sample.time) / lifetime
      const taper = Math.min(1, i / 7, (samples.length - 1 - i) / 5)
      const swell = Math.sin(sample.time / 140) * .18 + .82
      const spread = breadth * Math.sqrt(life) * taper * swell * scale
      const center = offset * spread
      left.push({ x: sample.x - dy / distance * (spread + center), y: sample.y + dx / distance * (spread + center) })
      right.push({ x: sample.x + dy / distance * (spread - center), y: sample.y - dx / distance * (spread - center) })
    }

    const outline = left.concat(right.reverse())
    const end = outline[outline.length - 1]
    ctx.beginPath()
    ctx.moveTo((end.x + outline[0].x) / 2, (end.y + outline[0].y) / 2)
    for (let i = 0; i < outline.length; i++) {
      const point = outline[i], next = outline[(i + 1) % outline.length]
      ctx.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2)
    }
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }

  function render(now: number) {
    frame = 0
    const dt = last ? Math.min(now - last, 40) : 16
    last = now
    while (samples.length && now - samples[0].time >= lifetime) samples.shift()
    context!.clearRect(0, 0, width, height)
    if (reduced.matches) {
      samples.length = 0
      head = pointer = undefined
      last = 0
      return
    }

    const moving = pointer && head && Math.hypot(pointer.x - head.x, pointer.y - head.y) > .8
    if (moving && pointer && head) {
      const follow = 1 - Math.exp(-dt / 82)
      head.x += (pointer.x - head.x) * follow
      head.y += (pointer.y - head.y) * follow
      const latest = samples.at(-1)
      if (!latest || Math.hypot(head.x - latest.x, head.y - latest.y) > 3) samples.push({ ...head, time: now })
    }

    if (samples.length >= 3) {
      drawBand(context!, now, 1, .07, 'rgba(88, 100, 89, .10)')
      drawBand(context!, now, .58, -.52, 'rgba(104, 117, 111, .075)')
    }
    if (moving || samples.length) frame = requestAnimationFrame(render)
    else last = 0
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reduced.matches) return
    const bounds = hero.getBoundingClientRect()
    pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
    if (pointer.x < 0 || pointer.x > bounds.width || pointer.y < 0 || pointer.y > bounds.height) {
      head = pointer = undefined
      return
    }
    head ??= { ...pointer }
    if (!frame) frame = requestAnimationFrame(render)
  }, { passive: true })

  function leave() { head = pointer = undefined }
  document.documentElement.addEventListener('pointerleave', leave)
  window.addEventListener('blur', leave)
}
