const track = document.querySelector('.availability-strip__track')!
const message = '<span>OPEN TO WORK <b>✦</b> REMOTE ROLES <b>✦</b> BASED IN BOMBAY <b>✦</b> US / UK / EU <b>✦</b></span>'
track.innerHTML = message.repeat(8)

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const symbols = '!<>—_\\/[]{}=+*^?#@$%&'

for (const link of document.querySelectorAll<HTMLAnchorElement>('.portfolio-menu li a')) {
  const label = link.textContent!
  link.setAttribute('aria-label', label.slice(1, -1))
  let frameRequest = 0

  link.addEventListener('mouseenter', () => {
    if (reducedMotion.matches) return
    cancelAnimationFrame(frameRequest)
    const letters = Array.from(label, (letter, index) => {
      const start = Math.floor(index * 1.1)
      return { letter, start, end: start + 5 + Math.floor(Math.random() * 12), symbol: '' }
    })
    let frame = 0
    function tick() {
      link.textContent = letters.map(entry => {
        if (entry.letter === ' ' || frame >= entry.end) return entry.letter
        if (frame < entry.start) return '_'
        if (!entry.symbol || Math.random() < .3) entry.symbol = symbols[Math.floor(Math.random() * symbols.length)]
        return entry.symbol
      }).join('')
      if (letters.some(entry => frame < entry.end)) {
        frame++
        frameRequest = requestAnimationFrame(tick)
      }
    }
    tick()
  })
}
