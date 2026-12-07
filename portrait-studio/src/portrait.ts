import * as THREE from 'three'
import { defaults, bundledPortrait, type PortraitSource, type Settings } from './settings'
import { Motion } from './motion'
import { fragmentShader, vertexShader } from './shaders'

export class Portrait {
  private settings: Settings
  private source: PortraitSource
  private readonly fallback = document.createElement('img')
  private readonly motion = new Motion()
  private readonly events = new AbortController()
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(34, 1, .1, 20)
  private readonly resize: ResizeObserver
  private readonly visibility: IntersectionObserver
  private renderer?: THREE.WebGLRenderer
  private mesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private visible = true
  private frame = 0
  private last = 0
  private time = 0
  private disposed = false
  private pending = 0
  private contextLost = false

  constructor(private readonly root: HTMLElement, source = bundledPortrait, settings = defaults,
              private readonly onStatus: (status: string) => void = () => {},
              hoverTarget?: HTMLElement) {
    this.settings = { ...settings }
    this.source = source
    this.fallback.alt = 'Front-facing portrait wearing a burgundy knit beanie and translucent glasses'
    this.fallback.className = 'portrait-fallback'
    root.append(this.fallback)
    const signal = this.events.signal
    if (hoverTarget) {
      hoverTarget.addEventListener('pointermove', event => {
        if (event.pointerType === 'mouse') this.motion.track(event, hoverTarget.getBoundingClientRect())
      }, { signal, passive: true })
      hoverTarget.addEventListener('pointerleave', () => this.motion.neutral(), { signal })
    } else {
      window.addEventListener('pointermove', event => {
        if (event.pointerType !== 'touch' || event.buttons) this.motion.track(event, root.getBoundingClientRect())
      }, { signal, passive: true })
    }
    document.documentElement.addEventListener('pointerleave', () => this.motion.neutral(), { signal })
    window.addEventListener('blur', () => this.motion.neutral(), { signal })
    window.addEventListener('pointerup', event => {
      if (event.pointerType === 'touch') this.motion.neutral()
    }, { signal })
    window.addEventListener('pointercancel', () => this.motion.neutral(), { signal })
    root.addEventListener('pointerenter', () => { this.motion.hover = true }, { signal })
    root.addEventListener('pointerleave', () => { this.motion.hover = false }, { signal })
    root.addEventListener('click', () => this.react(), { signal })
    document.addEventListener('visibilitychange', () => this.schedule(), { signal })
    this.reduced.addEventListener('change', () => { this.motion.neutral(); this.schedule() }, { signal })
    this.resize = new ResizeObserver(() => this.updateLayout())
    this.resize.observe(root)
    this.visibility = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting
      this.schedule()
    })
    this.visibility.observe(root)
    this.update(settings)
    void this.setSource(source)
  }

  update(settings: Settings) {
    const geometryChanged = this.settings.quality !== settings.quality
    this.settings = { ...settings }
    this.root.style.setProperty('--scene-bg', settings.background)
    this.fallback.src = settings.compare ? this.source.image : this.source.cutout ?? this.source.image
    this.fallback.classList.toggle('is-original', settings.compare)
    if (geometryChanged && this.mesh) {
      this.mesh.geometry.dispose()
      this.mesh.geometry = this.geometry()
    }
    this.updateLayout()
  }

  react() {
    if (this.settings.click && !this.reduced.matches) this.motion.reaction = this.time
  }

  async setSource(source: PortraitSource) {
    const ticket = ++this.pending
    this.source = source
    this.update(this.settings)
    this.root.classList.remove('ready')
    this.onStatus('Loading portrait')
    try {
      if (!this.renderer) {
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
        this.renderer = renderer
        renderer.setClearColor(0, 0)
        renderer.domElement.setAttribute('aria-hidden', 'true')
        this.root.append(renderer.domElement)
        renderer.domElement.addEventListener('webglcontextlost', event => {
          event.preventDefault()
          this.contextLost = true
          this.root.classList.remove('ready')
          this.onStatus('Static fallback')
          this.schedule()
        }, { signal: this.events.signal })
        renderer.domElement.addEventListener('webglcontextrestored', () => {
          this.contextLost = false
          if (this.mesh) {
            if (!this.settings.compare) this.root.classList.add('ready')
            this.onStatus('WebGL active')
            this.schedule()
          }
        }, { signal: this.events.signal })
      }
      const loader = new THREE.TextureLoader()
      const results = await Promise.allSettled([loader.loadAsync(source.image), loader.loadAsync(source.map)])
      if (ticket !== this.pending || this.disposed || results.some(result => result.status === 'rejected')) {
        for (const result of results) if (result.status === 'fulfilled') result.value.dispose()
        if (ticket === this.pending && !this.disposed) this.onStatus('Static fallback')
        return
      }
      if (results[0].status !== 'fulfilled' || results[1].status !== 'fulfilled') return
      const image = results[0].value
      const map = results[1].value
      image.colorSpace = THREE.SRGBColorSpace
      map.colorSpace = THREE.NoColorSpace
      const uniforms = {
        uImage: { value: image }, uMap: { value: map },
        uDepth: { value: 0 }, uPerspective: { value: 0 }, uBreath: { value: 0 },
        uPitch: { value: 0 }, uYaw: { value: 0 }, uBlink: { value: 0 },
        uView: { value: 0 }, uExtracted: { value: Number(Boolean(source.extracted)) },
        uGaze: { value: new THREE.Vector2() },
        uLeftEye: { value: new THREE.Vector4(...source.eyes[0]) },
        uRightEye: { value: new THREE.Vector4(...source.eyes[1]) },
      }
      this.releaseMesh()
      this.mesh = new THREE.Mesh(this.geometry(), new THREE.ShaderMaterial({
        uniforms, vertexShader, fragmentShader, transparent: true,
      }))
      this.mesh.frustumCulled = false
      this.scene.add(this.mesh)
      this.updateLayout()
      this.onStatus(this.contextLost ? 'Static fallback' : 'WebGL active')
    } catch {
      this.onStatus('Static fallback')
    }
  }

  private geometry() {
    const rows = this.settings.quality === 'Low' ? 70 : this.settings.quality === 'Medium' ? 126 : 192
    return new THREE.PlaneGeometry(2 * this.source.aspect, 2, Math.round(rows * this.source.aspect), rows)
  }

  private updateLayout() {
    const { clientWidth: width, clientHeight: height } = this.root
    if (!width || !height) return
    this.camera.aspect = width / height
    // Leave room for live motion while keeping the source view fully in frame.
    const portraitHeight = Math.min(height, width / this.source.aspect) * .9
    const projectedHeight = this.settings.compare
      ? portraitHeight
      : portraitHeight * this.settings.scale / this.settings.distance
    const distance = 1 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    this.camera.position.z = distance * height / projectedHeight
    this.camera.updateProjectionMatrix()
    this.fallback.style.width = `${projectedHeight * this.source.aspect}px`
    this.fallback.style.height = `${projectedHeight}px`
    if (this.renderer) {
      const cap = { Low: 1, Medium: 1.4, High: 1.8 }[this.settings.quality] ?? 1.8
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, cap, width < 580 ? 1.5 : 2))
      this.renderer.setSize(width, height, false)
    }
    this.root.classList.toggle('ready', Boolean(this.mesh) && !this.contextLost && !this.settings.compare)
    this.schedule()
  }

  private schedule() {
    if (this.disposed || !this.renderer || !this.mesh || this.contextLost || !this.visible || document.hidden || this.settings.compare) {
      if (this.frame) cancelAnimationFrame(this.frame)
      this.frame = 0
      this.last = 0
      return
    }
    if (!this.frame) this.frame = requestAnimationFrame(this.draw)
  }

  private draw = (now: number) => {
    this.frame = 0
    const mesh = this.mesh
    if (!mesh || !this.renderer) return
    const s = this.settings
    const delta = this.last ? Math.min(.05, (now - this.last) / 1000) : 1 / 60
    this.last = now
    this.time += delta * s.speed
    const t = this.time
    this.motion.smooth(delta * s.speed, s.smoothing)
    const moving = !this.reduced.matches && !s.depthView && !s.wireframe
    const yaw = moving && s.headTracking ? THREE.MathUtils.degToRad(s.horizontal) * this.motion.x : 0
    const pitch = moving && s.headTracking ? THREE.MathUtils.degToRad(s.vertical) * this.motion.y : 0
    const pulse = t - this.motion.reaction
    const tilt = moving && s.click && pulse >= 0 && pulse < 1.25 ? Math.sin(Math.PI * pulse / 1.25) ** 2 : 0
    const engagement = s.hover && this.motion.hover ? 1.2 : 1
    const gaze = moving && s.eyeTracking ? s.eyes / 100 * engagement : 0
    const u = mesh.material.uniforms
    mesh.rotation.set(pitch * .38, yaw * .32, tilt * .036)
    u.uYaw.value = yaw * .75 * s.perspective / 50
    u.uPitch.value = pitch * .7 * s.perspective / 50
    u.uDepth.value = s.depth / 100 * .66
    u.uPerspective.value = 1 / this.camera.position.z
    u.uBreath.value = moving && s.breathing ? s.breath / 100 * .021 * (Math.sin(t * 1.55 + .18 * Math.sin(t * .37)) + .3) : 0
    u.uGaze.value.set(this.motion.x * gaze * .015, -this.motion.y * gaze * .006)
    u.uBlink.value = moving && s.blink ? this.motion.blinking(t, s.blinkRate) : 0
    u.uView.value = Number(s.depthView)
    mesh.material.wireframe = s.wireframe
    this.renderer.render(this.scene, this.camera)
    if (moving) this.schedule()
    else this.last = 0
  }

  private releaseMesh() {
    if (!this.mesh) return
    const { geometry, material } = this.mesh
    this.scene.remove(this.mesh)
    geometry.dispose()
    material.uniforms.uImage.value.dispose()
    material.uniforms.uMap.value.dispose()
    material.dispose()
    this.mesh = undefined
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.events.abort()
    this.resize.disconnect()
    this.visibility.disconnect()
    this.releaseMesh()
    this.renderer?.dispose()
    this.renderer?.domElement.remove()
    this.fallback.remove()
    this.root.classList.remove('ready')
  }
}
