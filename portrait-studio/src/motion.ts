export class Motion {
  x = 0
  y = 0
  targetX = 0
  targetY = 0
  hover = false
  reaction = -10
  nextBlink = 4
  blinkStart = -10
  double = false

  track(event: PointerEvent, bounds: DOMRect) {
    this.targetX = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1))
    this.targetY = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1))
  }

  neutral() {
    this.targetX = this.targetY = 0
    this.hover = false
  }

  smooth(delta: number, smoothing: number) {
    const blend = 1 - Math.pow(Math.min(.99, smoothing / 100), delta * 60)
    this.x += (this.targetX - this.x) * blend
    this.y += (this.targetY - this.y) * blend
  }

  blinking(time: number, rate: number) {
    if (time >= this.nextBlink) {
      this.blinkStart = time
      if (this.double) {
        this.double = false
        this.nextBlink = time + (3 + Math.random() * 4) / rate
      } else {
        this.double = Math.random() < .16
        this.nextBlink = time + (this.double ? .25 : (3 + Math.random() * 4) / rate)
      }
    }
    const phase = time - this.blinkStart
    if (phase < 0 || phase > .18) return 0
    return Math.sin(Math.PI * Math.pow(phase / .18, .75)) ** 2
  }
}
