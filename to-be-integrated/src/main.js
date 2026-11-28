/* v30-style block-print video background — self-contained, no cursor effects. */
import * as THREE from 'three'

export function startBackground(canvas, video, fallback, onFailure) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'high-performance' })
  renderer.setClearColor(0x0a1418, 1)

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  /* the four shade glyphs from v30: █ ▓ ▒ ░ */
  const BLOCKS = [0x2588, 0x2593, 0x2592, 0x2591]
  function blockAtlas() {
    const size = 32
    const c = document.createElement('canvas')
    c.width = size * BLOCKS.length
    c.height = size
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.fillStyle = '#fff'
    ctx.font = `bold ${size - 2}px Consolas, 'Courier New', monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    BLOCKS.forEach((code, i) => ctx.fillText(String.fromCharCode(code), i * size + size / 2, size / 2))
    const tex = new THREE.CanvasTexture(c)
    tex.minFilter = tex.magFilter = THREE.NearestFilter
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
    return tex
  }

  const uniforms = {
    uImage: { value: null },
    uAtlas: { value: blockAtlas() },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uCell: { value: 6 },
    uImageAspect: { value: 2 },
    uProgress: { value: 0 },
    uTime: { value: 0 },
  }

  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uImage, uAtlas;
      uniform vec2 uResolution;
      uniform float uCell, uImageAspect, uProgress, uTime;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

      void main() {
        vec2 frag = gl_FragCoord.xy;
        vec2 res = uResolution;
        vec2 st = frag / res;
        float screenAspect = res.x / res.y;

        vec2 scale = vec2(1.0);
        if (screenAspect > uImageAspect) scale.y = uImageAspect / screenAspect;
        else scale.x = screenAspect / uImageAspect;

        float zoom = 1.0 + uProgress * 0.03;
        vec2 drift = vec2(sin(uTime * 0.09) * 0.0017, cos(uTime * 0.07) * 0.0013);
        vec2 uv = (st - 0.5) * scale / zoom + 0.5 + drift;

        float ca = 0.0025;
        vec3 photo = vec3(
          texture2D(uImage, uv + vec2(ca, 0.0)).r,
          texture2D(uImage, uv).g,
          texture2D(uImage, uv - vec2(ca, 0.0)).b
        );

        vec3 post = floor(photo * 6.0 + 0.5) / 6.0;
        float lum = dot(post, vec3(0.299, 0.587, 0.114));

        vec3 inkA   = vec3(0.025, 0.09, 0.14);
        vec3 midA   = vec3(0.11, 0.48, 0.55);
        vec3 litA   = vec3(0.93, 0.88, 0.72);
        vec3 inkB   = vec3(0.09, 0.055, 0.13);
        vec3 midB   = vec3(0.52, 0.29, 0.35);
        vec3 litB   = vec3(0.99, 0.82, 0.60);

        float g = smoothstep(0.0, 1.0, uProgress);
        vec3 ink = mix(inkA, inkB, g);
        vec3 mid = mix(midA, midB, g);
        vec3 lit = mix(litA, litB, g);

        vec3 duo = mix(ink, mid, smoothstep(0.05, 0.6, lum));
        duo = mix(duo, lit, smoothstep(0.55, 1.0, lum));
        vec3 col = mix(post, duo, 0.72);

        float level = clamp(floor(lum * 4.0), 0.0, 3.0);
        vec2 local = fract(frag / uCell);
        float mask = texture2D(uAtlas, vec2((level + local.x) / 4.0, local.y)).r;
        col *= mix(1.0, 0.55 + 0.75 * mask, 0.58);

        col += (hash(frag) - 0.5) * 0.055;
        float vig = 1.0 - smoothstep(0.35, 1.0, length((st - 0.5) * vec2(1.15, 1.0)));
        col *= mix(0.72, 1.0, vig);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  })

  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material))

  const texture = new THREE.VideoTexture(video)
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.colorSpace = THREE.SRGBColorSpace
  uniforms.uImage.value = texture

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(window.innerWidth, window.innerHeight, false)
    uniforms.uResolution.value.copy(renderer.getDrawingBufferSize(new THREE.Vector2()))
    uniforms.uCell.value = 6 * renderer.getPixelRatio()
  }
  window.addEventListener('resize', resize, { passive: true })
  resize()

  let disposed = false
  let frameId = 0
  let last = performance.now()
  function updateAspect() {
    uniforms.uImageAspect.value = video.videoWidth / video.videoHeight
  }
  let pausedByUser = false
  function play() {
    if (disposed || document.hidden || pausedByUser) return
    video.play().then(() => {
      if (!disposed && !video.paused) {
        fallback.hidden = false
        fallback.textContent = 'Pause background'
      }
    }).catch(() => {
      if (disposed || document.hidden || pausedByUser) return
      cancelAnimationFrame(frameId)
      fallback.hidden = false
      fallback.textContent = 'Play background'
    })
  }
  function togglePlayback() {
    pausedByUser = !video.paused
    visibility()
    if (pausedByUser) fallback.textContent = 'Play background'
  }
  function onScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    uniforms.uProgress.value = Math.min(1, Math.max(0, window.scrollY / max))
  }
  function frame(now) {
    if (disposed || document.hidden) return
    uniforms.uTime.value += Math.min(0.05, (now - last) / 1000)
    last = now
    try { renderer.render(scene, camera) } catch { onFailure(); return }
    frameId = requestAnimationFrame(frame)
  }
  function visibility() {
    cancelAnimationFrame(frameId)
    if (document.hidden || pausedByUser) video.pause()
    else { play(); frameId = requestAnimationFrame(frame) }
  }
  video.addEventListener('loadedmetadata', updateAspect)
  video.addEventListener('error', onFailure)
  canvas.addEventListener('webglcontextlost', onFailure)
  fallback.addEventListener('click', togglePlayback)
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('visibilitychange', visibility)
  video.src = video.dataset.src
  onScroll()
  visibility()
  return () => {
    disposed = true
    cancelAnimationFrame(frameId)
    window.removeEventListener('resize', resize)
    window.removeEventListener('scroll', onScroll)
    document.removeEventListener('visibilitychange', visibility)
    video.removeEventListener('loadedmetadata', updateAspect)
    video.removeEventListener('error', onFailure)
    canvas.removeEventListener('webglcontextlost', onFailure)
    fallback.removeEventListener('click', togglePlayback)
    video.pause()
    video.removeAttribute('src')
    video.load()
    scene.children[0].geometry.dispose()
    material.dispose()
    uniforms.uAtlas.value.dispose()
    texture.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
