import { cityStudy } from './jerusalem.js'
/* Adapted from The Anselm Project Bible Atlas, https://www.anselm-project.com/atlas/ (2026-12-20). */
import { action, drag, json, passageCard, profile, savedPlaces } from './study.js'
import { guide, elevation } from './guide.js'
import { modernLayer } from './modern.js'
import { createScenery } from './scenery.js'
;(function () {
  'use strict'
  const formatNumber = new Intl.NumberFormat('en-US').format
  const formatDates = (dates) => dates.replace(/\b\d{4,}\b/g, formatNumber)

  var $ = function (id) {
    return document.getElementById(id)
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag)
    if (cls) e.className = cls
    if (text != null) e.textContent = text
    return e
  }
  var cv = $('gl'),
    gl = cv.getContext('webgl2', { antialias: true, alpha: false })

  const params = new URLSearchParams(location.search)
  function fail(msg) {
    const box = el('div', 'note')
    box.setAttribute('role', 'alert')
    const link = el('a', '', 'Open the 2D map')
    link.href = document.querySelector('#links a[href*=map]').getAttribute('href')
    box.append(el('p', '', msg), link)
    document.body.appendChild(box)
  }
  if (!gl) {
    fail('The 3D atlas requires WebGL 2.')
    return
  }
  cv.addEventListener('webglcontextlost', () =>
    fail('The map stopped drawing. Reload to try again.')
  )
  async function load(file) {
    const response = await fetch('data/' + file + '.json')
    if (!response.ok) throw new Error('Could not load ' + file)
    return response.json()
  }
  var narrow = matchMedia('(max-width:1000px)')

  /* ---------- the world: degrees, flattened at 32 north; one unit is one degree of latitude (about 111 km) ---------- */
  var LON0 = 35.2,
    LAT0 = 31.8,
    COS = Math.cos((32 * Math.PI) / 180),
    KM = 111.2
  function wx(lon) {
    return (lon - LON0) * COS
  }
  function wz(lat) {
    return -(lat - LAT0)
  }

  /* ---------- shaders ---------- */
  var VS = `#version 300 es
  precision highp float;
  in vec3 aP;                      /* u, v across the sheet of land; 1 = this point hangs down as the slab's side */
  uniform sampler2D uH; uniform vec4 uB; uniform vec3 uO; uniform float uEx; uniform mat4 uM;
  out vec2 vUV; out float vSide;
  void main(){
    vec3 t = textureLod(uH, aP.xy, 0.).rgb;
    float h = mix(t.r, 0., smoothstep(.35, .8, t.g));
    float lon = uB.x + aP.x * uB.z, lat = uB.y - aP.y * uB.w;
    vec3 p = vec3((lon - uO.x) * uO.z, h / 111.2 * uEx - aP.z * .5, -(lat - uO.y));
    gl_Position = uM * vec4(p, 1.); vUV = aP.xy; vSide = aP.z;
  }`
  var FS = `#version 300 es
  precision highp float;
  in vec2 vUV; in float vSide; out vec4 o;
  uniform float uWaves;
  uniform sampler2D uH; uniform vec2 uTexel, uKm; uniform vec4 uB, uCut; uniform float uSh, uT, uFine, uOMix, uOOn; uniform sampler2D uOA, uOB;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float H(vec2 uv){ vec3 t = texture(uH, uv).rgb; return mix(t.r, 0., smoothstep(.35, .8, t.g)); }
  // Long, broken crests travel across both elevation sheets in the same coordinates.
  float ripples(vec2 p, float time){
    float bend = noise(p * vec2(1.2, .48) + time * .16);
    float phase = p.y + .85 * bend - time;
    float crest = abs(fract(phase) - .5);
    float glint = smoothstep(.58, .95, noise(p * vec2(2.2, 1.8) - vec2(time * .25, time)));
    return (1. - smoothstep(.02, .155, crest)) * glint;
  }
  void main(){
    float lon = uB.x + vUV.x * uB.z, lat = uB.y - vUV.y * uB.w;
    if (lon > uCut.x && lon < uCut.z && lat < uCut.y && lat > uCut.w) discard;
    if (vSide > .001){ o = vec4(mix(vec3(.50, .40, .30), vec3(.36, .28, .22), vSide), 1.); return; }
    vec3 t = texture(uH, vUV).rgb; float h = t.r;
    float hx = H(vUV + vec2(uTexel.x, 0.)) - H(vUV - vec2(uTexel.x, 0.)), hy = H(vUV + vec2(0., uTexel.y)) - H(vUV - vec2(0., uTexel.y));
    vec3 n = normalize(vec3(-hx / (2. * uKm.x) * uSh, 1., -hy / (2. * uKm.y) * uSh));
    float d = clamp(dot(n, normalize(vec3(-.62, .58, -.52))) * 1.25 - .12, 0., 1.);
    /* the land: olive lowlands, ochre hills, pale stone heights, a warmer tan below the sea's level */
    vec3 c = mix(vec3(.72, .72, .52), vec3(.83, .74, .54), smoothstep(.0, .55, h));
    c = mix(c, vec3(.89, .82, .68), smoothstep(.6, 1.5, h));
    c = mix(c, vec3(.97, .95, .91), smoothstep(1.9, 3.1, h));
    c = mix(c, vec3(.74, .61, .43), smoothstep(0., -.3, h));
    vec2 g = vec2(lon, lat) * uFine;
    float brush = noise(g * 34.) * .6 + noise(g * 110. + 7.) * .4;
    c *= .94 + brush * .12;
    c = mix(c * vec3(.50, .45, .55), c * vec3(1.13, 1.09, .99), d);
    float k = h * 5.; float line = 1. - smoothstep(0., 1.4, abs(fract(k - .5) - .5) / fwidth(k));
    c = mix(c, c * .8, line * .32 * step(.02, abs(h)));
    /* the lands of a period: colour laid into the ground, lit with it */
    vec4 ov = mix(texture(uOA, vUV), texture(uOB, vUV), uOMix); float ok = uOOn * .52;
    c = c * (1. - ov.a * ok) + ov.rgb * ok * mix(.62, 1.1, d) * (.94 + brush * .12);
    if (max(t.g, t.b) < .4) { o = vec4(c, 1.); return; }
    /* the sea: lighter over the shallows, with two crossing trains of waves */
    float depth = max(0., -h);
    vec3 s = mix(vec3(.52, .72, .74), vec3(.24, .43, .55), smoothstep(0., 1.6, depth));
    vec2 p = vec2(lon + lat * .4, lat - lon * .4);
    float swell = noise(p * vec2(4., 13.) - vec2(.08, .29) * uT);
    float waves = ripples(p * vec2(7., 17.), uT * .42)
      + .62 * ripples(vec2(lon, lat) * vec2(13., 32.), uT * .6);
    float shore = smoothstep(.45, .5, t.g) * (1. - smoothstep(.5, .9, t.g));
    s = mix(s, vec3(.90, .94, .90), shore * .6);
    vec3 water = mix(s, vec3(.33, .58, .65), t.b);
    water += vec3(.07, .12, .13) * (swell - .4);
    water = mix(water, vec3(.87, .99, .96), waves * .41 * uWaves);
    c = mix(c, water, smoothstep(.45, .55, max(t.g, t.b)));
    o = vec4(c, 1.);
  }`
  function sh(type, src) {
    var s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  var prog,
    U = {}
  function initTerrain() {
    prog = gl.createProgram()
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS))
    gl.bindAttribLocation(prog, 0, 'aP')
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Terrain unavailable')
    }
    ;[
      'uH',
      'uB',
      'uO',
      'uEx',
      'uM',
      'uTexel',
      'uKm',
      'uCut',
      'uSh',
      'uT',
      'uWaves',
      'uFine',
      'uOMix',
      'uOOn',
      'uOA',
      'uOB',
    ].forEach(function (n) {
      U[n] = gl.getUniformLocation(prog, n)
    })
  }

  try {
    initTerrain()
  } catch {
    fail('The land could not be drawn on this device.')
    return
  }

  /* a sheet of land: a grid of points, with a rim that hangs down so the land reads as a slab */
  function sheet(nx, ny) {
    var v = [],
      ix = [],
      x,
      y
    for (y = 0; y <= ny; y++) for (x = 0; x <= nx; x++) v.push(x / nx, y / ny, 0)
    for (y = 0; y < ny; y++)
      for (x = 0; x < nx; x++) {
        var a = y * (nx + 1) + x,
          b = a + 1,
          c = a + nx + 1,
          d = c + 1
        ix.push(a, c, b, b, c, d)
      }
    function rim(pts) {
      var base = v.length / 3
      pts.forEach(function (p) {
        v.push(p[0], p[1], 0, p[0], p[1], 1)
      })
      for (var i = 0; i < pts.length - 1; i++) {
        var q = base + i * 2
        ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3)
      }
    }
    var t = [],
      r = [],
      bt = [],
      l = []
    for (x = 0; x <= nx; x++) {
      t.push([x / nx, 0])
      bt.push([x / nx, 1])
    }
    for (y = 0; y <= ny; y++) {
      l.push([0, y / ny])
      r.push([1, y / ny])
    }
    rim(t)
    rim(bt)
    rim(l)
    rim(r)
    var vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    var vb = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vb)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
    var ib = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW)
    return { vao: vao, n: ix.length }
  }

  /* ---------- the land's own files (built by Anselm V6 Design/atlas/build/heightmaps.py; this table is a copy of atlas/land.json) ----------
     Each region is a coarse base shown at once, then the fine detail and a sharp coastline added on top of it. */
  var LAND = {
    wide: {
      w: 2560,
      h: 1360,
      north: 46,
      south: 12,
      west: -8,
      east: 56,
      off: 1500,
      f: 4,
      step: 8,
      first: 'wide_first.png',
      fw: 640,
      fh: 340,
      detail: 'wide_detail.webp',
      mask: 'wide_mask.png',
    },
    holy: {
      w: 1320,
      h: 1680,
      north: 34.5,
      south: 27.5,
      west: 32,
      east: 37.5,
      off: 1500,
      f: 3,
      step: 2,
      first: 'holy_first.png',
      fw: 440,
      fh: 560,
      detail: 'holy_detail.webp',
      mask: 'holy_mask.png',
    },
  }
  function img(file) {
    return new Promise(function (res, rej) {
      var im = new Image()
      im.onload = function () {
        res(im)
      }
      im.onerror = rej
      im.src = 'data/' + file
    })
  }
  function pixels(im, w, h) {
    var c = document.createElement('canvas')
    c.width = w
    c.height = h
    var x = c.getContext('2d', { willReadFrequently: true })
    x.drawImage(im, 0, 0, w, h)
    return x.getImageData(0, 0, w, h).data
  }
  function upload(m, f, w, h, hk) {
    var tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB16F, w, h, 0, gl.RGB, gl.FLOAT, f)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (m.tex) gl.deleteTexture(m.tex)
    m.tex = tex
    m.tw = w
    m.th = h
    m.hk = hk
  }
  /* the base: heights in metres, sea depth in metres, shown as it is */
  function first(m) {
    return img(m.first).then(function (im) {
      var w = m.fw,
        h = m.fh,
        px = pixels(im, w, h),
        n = w * h,
        f = new Float32Array(n * 3),
        hk = new Float32Array(n),
        base = new Float32Array(n),
        dep = new Float32Array(n)
      for (var i = 0; i < n; i++) {
        var v = ((px[i * 4] << 8) | px[i * 4 + 1]) - m.off,
          b = px[i * 4 + 2],
          sea = b > 0 && b < 255
        base[i] = v
        dep[i] = sea ? b * 25 : 0
        f[i * 3] = sea ? -b * 0.025 : v / 1000
        f[i * 3 + 1] = sea ? 1 : 0
        f[i * 3 + 2] = b === 255 ? 1 : 0
        hk[i] = sea ? 0 : v / 1000
      }
      m.base = base
      m.dep = dep
      upload(m, f, w, h, hk)
      return m
    })
  }
  /* the detail: the base stretched to full size, plus the fine heights, with the true coast. Done a band of rows at a time so the map keeps moving. */
  function sharp(m) {
    return Promise.all([img(m.detail), img(m.mask)]).then(function (got) {
      var w = m.w,
        h = m.h,
        dp = pixels(got[0], w, h),
        kp = pixels(got[1], w, h),
        n = w * h,
        f = new Float32Array(n * 3),
        hk = new Float32Array(n),
        bw = m.fw,
        bh = m.fh,
        base = m.base,
        dep = m.dep,
        step = m.step,
        fac = m.f
      var x0 = new Int32Array(w),
        x1 = new Int32Array(w),
        fx = new Float32Array(w),
        x,
        y = 0
      for (x = 0; x < w; x++) {
        var sx = Math.min(bw - 1, Math.max(0, (x + 0.5) / fac - 0.5))
        x0[x] = Math.floor(sx)
        x1[x] = Math.min(bw - 1, x0[x] + 1)
        fx[x] = sx - x0[x]
      }
      return new Promise(function (res) {
        ;(function band() {
          var end = Math.min(h, y + 160)
          for (; y < end; y++) {
            var sy = Math.min(bh - 1, Math.max(0, (y + 0.5) / fac - 0.5)),
              y0 = Math.floor(sy),
              y1 = Math.min(bh - 1, y0 + 1),
              fy = sy - y0,
              r0 = y0 * bw,
              r1 = y1 * bw
            for (x = 0; x < w; x++) {
              var i = y * w + x,
                a = x0[x],
                b = x1[x],
                t = fx[x],
                k = kp[i * 4]
              if (k > 200) {
                var d =
                  (dep[r0 + a] * (1 - t) + dep[r0 + b] * t) * (1 - fy) +
                  (dep[r1 + a] * (1 - t) + dep[r1 + b] * t) * fy
                f[i * 3] = -Math.max(12, d) / 1000
                f[i * 3 + 1] = 1
              } else {
                var v =
                  ((base[r0 + a] * (1 - t) + base[r0 + b] * t) * (1 - fy) +
                    (base[r1 + a] * (1 - t) + base[r1 + b] * t) * fy +
                    (dp[i * 4] - 128) * step) /
                  1000
                f[i * 3] = v
                hk[i] = v
                if (k > 60) f[i * 3 + 2] = 1
              }
            }
          }
          if (y < h) setTimeout(band, 0)
          else {
            upload(m, f, w, h, hk)
            res(m)
          }
        })()
      })
    })
  }
  var WIDE, HOLY
  function inside(m, lon, lat) {
    return m && lon > m.west && lon < m.east && lat < m.north && lat > m.south
  }
  function heightKm(lon, lat) {
    var m = inside(HOLY, lon, lat) ? HOLY : inside(WIDE, lon, lat) ? WIDE : null
    if (!m) return 0
    var x = Math.min(
        m.tw - 1,
        Math.max(0, Math.round(((lon - m.west) / (m.east - m.west)) * (m.tw - 1)))
      ),
      y = Math.min(
        m.th - 1,
        Math.max(0, Math.round(((m.north - lat) / (m.north - m.south)) * (m.th - 1)))
      )
    return m.hk[y * m.tw + x]
  }

  /* ---------- the eye: a 3/4 view with no perspective, so near and far are drawn at one size ---------- */
  var cam = { x: wx(35.3), z: wz(31.9), s: 1.5, yaw: -0.42, pitch: 0.68 },
    goal = null,
    W = 1,
    Hh = 1,
    DPR = 1,
    mat = new Float32Array(16),
    R = [1, 0, 0],
    Uv = [0, 1, 0],
    F = [0, 0, -1],
    dirty = true
  var VIEWS = {
    holy: { x: wx(35.3), z: wz(31.75), s: 1.55, yaw: -0.42 },
    wide: { x: wx(26), z: wz(31.5), s: 13.5, yaw: -0.2 },
  }
  let focusPlaces = null
  let passage = null
  let passageYear
  let beforeComparison
  const card = $('passage')
  const layerPanel = $('layerPanel')
  const scenery = $('scenery')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let drawScenery, sceneStart
  function resetScenery() {
    sceneStart = performance.now()
    dirty = true
  }
  scenery.onchange = resetScenery
  reducedMotion.addEventListener('change', resetScenery)
  const modern = modernLayer($('modern'), $('modernStatus'), () => {
    dirty = true
  })
  function toggleLayers(on) {
    layerPanel.hidden = !on
    $('layerToggle').setAttribute('aria-expanded', String(on))
  }
  $('layerToggle').onclick = () => toggleLayers(layerPanel.hidden)
  $('quickSearch').onclick = () => document.querySelector('[data-tab=search]').click()
  document.addEventListener('pointerdown', (e) => {
    if (!layerPanel.contains(e.target) && !$('layerToggle').contains(e.target)) toggleLayers(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !layerPanel.hidden) {
      e.stopImmediatePropagation()
      toggleLayers(false)
      $('layerToggle').focus()
    }
  })
  $('relief').oninput = () => {
    $('heightValue').textContent = $('relief').value + '%'
    dirty = true
  }
  $('allDots').onchange = () => {
    dirty = true
  }
  $('overhead').onchange = () => {
    cam.pitch = $('overhead').checked ? Math.PI / 2 : 0.68
    dirty = true
    if (focusPlaces) framePassage()
  }
  function resizeSheet(tall) {
    $('sheet').classList.toggle('tall', tall)
    if (chosen) fit([chosen], 300, Math.min(cam.s, 0.62))
    else if (journey) {
      const stops = jStops(journey)
      fit(
        fol < 0 ? stops : stops.slice(Math.max(0, fol - 1), Math.max(2, fol + 1)),
        300,
        fol < 0 ? 0.2 : 1.5
      )
    }
  }
  $('sheetGrip').onclick = () => resizeSheet(!$('sheet').classList.contains('tall'))
  drag($('sheetGrip'), (dy) => resizeSheet(dy < 0))

  function setupComparison() {
    for (const period of ERAS.periods) {
      for (const select of [$('periodA'), $('periodB')])
        select.add(new Option(period.name, period.show))
    }
    $('periodA').value = '-970'
    $('periodB').value = '28'
    $('compare').disabled = false
    $('compare').onclick = () => {
      toggleLayers(false)
      if (open) $('sheetClose').click()
      leavePassage()
      if ($('comparison').hidden)
        beforeComparison = { year: era.year, on: era.on, mode: show.mode, book: show.book }
      $('comparison').hidden = false
      for (const [id, select] of [
        ['firstPeriod', 'periodA'],
        ['secondPeriod', 'periodB'],
      ]) {
        const button = $(id)
        button.textContent = $(select).selectedOptions[0].text
        const year = Number($(select).value)
        button.onclick = () => {
          era.tween = null
          setMode('era')
          setYear(year)
          for (const item of $('comparison').querySelectorAll('button:not(#endCompare)'))
            item.setAttribute('aria-pressed', String(item === button))
        }
      }
      $('firstPeriod').click()
    }
    $('endCompare').onclick = () => {
      $('comparison').hidden = true
      if (beforeComparison) {
        Object.assign(show, { mode: beforeComparison.mode, book: beforeComparison.book })
        era.on = beforeComparison.on
        setYear(beforeComparison.year)
      }
    }
  }
  function framePassage() {
    if (card.hidden || card.classList.contains('expanded')) return
    if (!focusPlaces?.length) return
    const mobile = narrow.matches
    const side = mobile ? 0 : card.offsetWidth + 44
    const bottom = mobile ? card.offsetHeight + 50 : 190
    const top = 94
    const { yaw, pitch } = cam
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      sp = Math.sin(pitch)
    const a = focusPlaces.map((p) => p.x * cy + p.z * sy)
    const b = focusPlaces.map((p) => (p.x * sy - p.z * cy) * sp)
    const middle = (v) => (Math.max(...v) + Math.min(...v)) / 2
    const span = (v) => Math.max(...v) - Math.min(...v)
    // Long east-west passages need more horizontal room than a local city pair.
    const margin = span(a) > 8 ? 64 : 120
    const s = Math.max(
      0.56,
      (span(a) * Hh) / 2 / Math.max(90, W - side - margin),
      (span(b) * Hh) / 2 / Math.max(90, Hh - bottom - top - 64)
    )
    const x = middle(a) + (side * s) / Hh,
      z = (middle(b) - ((bottom - top) * s) / Hh) / sp
    fly({ x: cy * x + sy * z, z: sy * x - cy * z, s }, 650)
    document.body.style.setProperty('--passage-height', card.offsetHeight + 'px')
  }
  function leavePassage() {
    focusPlaces = null
    document.body.classList.remove('passage-mode')
    card.hidden = true
    dirty = true
    slide()
  }
  function resumePassage() {
    if (!passage) return
    if (open) $('sheetClose').click()
    $('comparison').hidden = true
    pick(null)
    endJourney()
    if (passageYear != null) {
      era.tween = null
      setMode('era')
      setYear(passageYear)
    }
    cam.yaw = -0.2
    if (!$('overhead').checked) cam.pitch = 0.84
    document.body.classList.add('passage-mode')
    focusPlaces = passageCard(
      passage,
      byId,
      pick,
      () => {
        leavePassage()
        setMode('all')
        fly(VIEWS.holy, 900)
      },
      resumePassage
    )
    if (!focusPlaces.length) {
      focusPlaces = null
      fly(VIEWS.holy, 600)
    }
    framePassage()
    dirty = true
    slide()
  }
  async function startPassage() {
    const ref = params.get('ref')
    if (!ref) return
    try {
      passage = await json(
        '/atlas/map/passage?' +
          new URLSearchParams({ ref, translation: params.get('translation') || '' })
      )
      if (!open && !journey && !chosen) resumePassage()
    } catch {
      if (open) return
      card.hidden = false
      card.replaceChildren(
        el('p', '', 'This passage could not be loaded.'),
        action('Retry', startPassage),
        action('Close', leavePassage)
      )
    }
  }
  new ResizeObserver(() => {
    if (card.hidden) return
    document.body.style.setProperty('--passage-height', card.offsetHeight + 'px')
    if (!card.classList.contains('expanded')) framePassage()
  }).observe(card)
  window.addEventListener('resize', framePassage)

  function exag() {
    return (Number($('relief').value) / 100) * (6 + 9 * Math.min(1, Math.max(0, (cam.s - 1.2) / 9)))
  }
  function setMat() {
    var cy = Math.cos(cam.yaw),
      sy = Math.sin(cam.yaw),
      cp = Math.cos(cam.pitch),
      sp = Math.sin(cam.pitch),
      asp = W / Hh,
      s = cam.s,
      D = 400
    R = [cy, 0, sy]
    F = [sy * cp, -sp, -cy * cp]
    Uv = [sy * sp, cp, -cy * sp]
    var T = [cam.x, 0, cam.z],
      tr = -(R[0] * T[0] + R[2] * T[2]),
      tu = -(Uv[0] * T[0] + Uv[2] * T[2]),
      tf = -(F[0] * T[0] + F[2] * T[2])
    mat.set([
      R[0] / (s * asp),
      Uv[0] / s,
      F[0] / D,
      0,
      R[1] / (s * asp),
      Uv[1] / s,
      F[1] / D,
      0,
      R[2] / (s * asp),
      Uv[2] / s,
      F[2] / D,
      0,
      tr / (s * asp),
      tu / s,
      tf / D,
      1,
    ])
  }
  function toScreen(x, y, z) {
    var dx = x - cam.x,
      dz = z - cam.z,
      asp = W / Hh
    return [
      (((dx * R[0] + dz * R[2]) / (cam.s * asp)) * 0.5 + 0.5) * W,
      (0.5 - ((dx * Uv[0] + y * Uv[1] + dz * Uv[2]) / cam.s) * 0.5) * Hh,
    ]
  }
  /* the point of flat ground under a place on the screen */
  function ground(px, py) {
    var a = ((px / W) * 2 - 1) * cam.s * (W / Hh),
      b = ((1 - (py / Hh) * 2) * cam.s) / Math.sin(cam.pitch),
      cy = Math.cos(cam.yaw),
      sy = Math.sin(cam.yaw)
    return [cam.x + cy * a + sy * b, cam.z + sy * a - cy * b]
  }
  function clampCam(c) {
    const limit = focusPlaces ? Math.max(19, (24 * Hh) / W) : 19
    c.s = Math.min(limit, Math.max(0.16, c.s))
    c.x = Math.min(wx(56), Math.max(wx(-8), c.x))
    c.z = Math.min(wz(12), Math.max(wz(46), c.z))
  }
  function size() {
    DPR = Math.min(2, devicePixelRatio || 1)
    W = innerWidth
    Hh = innerHeight
    cv.width = Math.round(W * DPR)
    cv.height = Math.round(Hh * DPR)
    var pc = $('paths')
    pc.width = cv.width
    pc.height = cv.height
    dirty = true
  }
  addEventListener('resize', size)

  function drawLand(m, sheetGeo, cut, t) {
    gl.bindVertexArray(sheetGeo.vao)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, m.ov[0])
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, m.ov[1])
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, m.tex)
    gl.uniform4f(U.uB, m.west, m.north, m.east - m.west, m.north - m.south)
    gl.uniform2f(U.uTexel, 1 / m.tw, 1 / m.th)
    gl.uniform2f(U.uKm, ((m.east - m.west) / m.tw) * KM * COS, ((m.north - m.south) / m.th) * KM)
    gl.uniform1f(U.uSh, m === WIDE ? 9 : 3.4)
    gl.uniform1f(U.uFine, m === WIDE ? 1 : 6)
    if (cut)
      gl.uniform4f(U.uCut, cut.west + 0.03, cut.north - 0.03, cut.east - 0.03, cut.south + 0.03)
    else gl.uniform4f(U.uCut, 0, 0, 0, 0)
    gl.drawElements(gl.TRIANGLES, sheetGeo.n, gl.UNSIGNED_INT, 0)
  }
  var geoW, geoH
  let lastDraw = 0
  function frame(now) {
    if (gl.isContextLost()) return
    requestAnimationFrame(frame)

    if (goal) {
      var k = Math.min(1, (now - goal.t0) / goal.ms),
        e = 1 - Math.pow(1 - k, 3),
        a = goal.from,
        b = goal.to
      cam.x = a.x + (b.x - a.x) * e
      cam.z = a.z + (b.z - a.z) * e
      cam.yaw = a.yaw + (b.yaw - a.yaw) * e
      cam.s = Math.exp(
        Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * e + Math.sin(Math.PI * k) * goal.lift
      )
      dirty = true
      if (k >= 1) goal = null
    }
    eraStep(now)
    if (line.tw) {
      var lk = Math.min(1, (now - line.tw.t0) / line.tw.ms),
        le = lk < 0.5 ? 2 * lk * lk : 1 - Math.pow(2 - 2 * lk, 2) / 2
      line.p = line.tw.from + (line.tw.to - line.tw.from) * le
      dirty = true
      if (lk >= 1) line.tw = null
    }
    // Keep the camera responsive, throttle ambient motion and let still scenes sleep.
    const moving = scenery.checked && !reducedMotion.matches
    if (!dirty && !era.fade && era.alpha === Number(era.on)) {
      if (!moving || now - lastDraw < 50) return
    }
    const seconds = moving ? Math.max(0, now - sceneStart) / 1000 : 0
    lastDraw = now
    setMat()
    gl.viewport(0, 0, cv.width, cv.height)
    gl.clearColor(0.914, 0.875, 0.804, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.useProgram(prog)
    gl.uniformMatrix4fv(U.uM, false, mat)
    gl.uniform3f(U.uO, LON0, LAT0, COS)
    const exaggeration = exag()
    gl.uniform1f(U.uEx, exaggeration)
    gl.uniform1f(U.uT, seconds)
    gl.uniform1f(U.uWaves, scenery.checked ? Math.min(1, 2 / cam.s) : 0)
    gl.uniform1i(U.uH, 0)
    gl.uniform1i(U.uOA, 1)
    gl.uniform1i(U.uOB, 2)
    gl.uniform1f(U.uOMix, era.mix)
    gl.uniform1f(U.uOOn, era.alpha)
    drawLand(WIDE, geoW, HOLY, now)
    drawLand(HOLY, geoH, null, now)
    if (scenery.checked && cam.s < 6) {
      drawScenery ??= createScenery(gl, sh, wx, wz, heightKm)
      drawScenery(mat, cam.s, exaggeration / KM, seconds, HOLY.hk, WIDE.hk)
    }
    if (dirty) {
      place()
      dirty = false
    }
  }
  function fly(to, ms, lift) {
    var b = {
      x: to.x,
      z: to.z,
      s: to.s == null ? cam.s : to.s,
      yaw: to.yaw == null ? cam.yaw : to.yaw,
    }
    clampCam(b)
    var dy = b.yaw - cam.yaw
    while (dy > Math.PI) {
      b.yaw -= 2 * Math.PI
      dy = b.yaw - cam.yaw
    }
    while (dy < -Math.PI) {
      b.yaw += 2 * Math.PI
      dy = b.yaw - cam.yaw
    }
    goal = {
      from: { x: cam.x, z: cam.z, s: cam.s, yaw: cam.yaw },
      to: b,
      t0: performance.now(),
      ms: reducedMotion.matches ? 1 : ms || 1400,
      lift: lift || 0,
    }
  }

  /* ---------- hand and pointer: drag to move, wheel or pinch to come closer, second button or two fingers to turn ---------- */
  var pts = {}
  cv.addEventListener('contextmenu', function (e) {
    e.preventDefault()
  })
  cv.addEventListener('pointerdown', function (e) {
    cv.setPointerCapture(e.pointerId)
    pts[e.pointerId] = { x: e.clientX, y: e.clientY, turn: e.button === 2 || e.shiftKey }
    goal = null
    cv.classList.add('drag')
  })

  cv.addEventListener('pointermove', function (e) {
    var p = pts[e.pointerId]
    if (!p) return
    var ids = Object.keys(pts),
      dx = e.clientX - p.x,
      dy = e.clientY - p.y
    if (ids.length === 1) {
      if (p.turn) {
        cam.yaw += dx * 0.006
        $('overhead').checked = false
        cam.pitch = Math.min(1.25, Math.max(0.42, cam.pitch + dy * 0.004))
      } else {
        var g0 = ground(p.x, p.y),
          g1 = ground(e.clientX, e.clientY)
        cam.x -= g1[0] - g0[0]
        cam.z -= g1[1] - g0[1]
      }
      p.x = e.clientX
      p.y = e.clientY
    } else if (ids.length === 2) {
      var o = pts[ids[0] == e.pointerId ? ids[1] : ids[0]],
        d0 = Math.hypot(p.x - o.x, p.y - o.y),
        a0 = Math.atan2(p.y - o.y, p.x - o.x)
      var mx0 = (p.x + o.x) / 2,
        my0 = (p.y + o.y) / 2,
        gA = ground(mx0, my0)
      p.x = e.clientX
      p.y = e.clientY
      var d1 = Math.hypot(p.x - o.x, p.y - o.y),
        a1 = Math.atan2(p.y - o.y, p.x - o.x),
        da = a1 - a0
      if (da > Math.PI) da -= 2 * Math.PI
      if (da < -Math.PI) da += 2 * Math.PI
      if (d0 > 8 && d1 > 8) cam.s *= d0 / d1
      cam.yaw += da
      var gB = ground((p.x + o.x) / 2, (p.y + o.y) / 2)
      cam.x += gA[0] - gB[0]
      cam.z += gA[1] - gB[1]
    }
    clampCam(cam)
    dirty = true
  })
  function up(e) {
    delete pts[e.pointerId]
    if (!Object.keys(pts).length) cv.classList.remove('drag')
  }
  cv.addEventListener('pointerup', up)
  cv.addEventListener('pointercancel', up)
  function wheel(e) {
    e.preventDefault()
    goal = null
    var g0 = ground(e.clientX, e.clientY)
    cam.s *= Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0032))
    clampCam(cam)
    var g1 = ground(e.clientX, e.clientY)
    cam.x += g0[0] - g1[0]
    cam.z += g0[1] - g1[1]
    clampCam(cam)
    dirty = true
  }
  /* the wheel works over a place's dot or name too, not only over bare land */
  cv.addEventListener('wheel', wheel, { passive: false })
  $('marks').addEventListener('wheel', wheel, { passive: false })
  $('zin').addEventListener('click', function () {
    fly({ x: cam.x, z: cam.z, s: cam.s * 0.55 }, 600)
  })
  $('zout').addEventListener('click', function () {
    fly({ x: cam.x, z: cam.z, s: cam.s * 1.8 }, 600)
  })
  $('north').addEventListener('click', function () {
    fly({ x: cam.x, z: cam.z, yaw: 0 }, 800)
  })
  /* the measure reads left to right across the screen, where the 3/4 view does not shorten the land */
  var STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000],
    lastMi = 0
  function measure() {
    var pxMile = Hh / (2 * cam.s) / (KM / 1.609344),
      want = narrow.matches ? 90 : 120,
      mi = STEPS[0]
    for (var i = 0; i < STEPS.length; i++) {
      if (STEPS[i] * pxMile <= want) mi = STEPS[i]
    }
    $('scaleBar').style.width = (mi * pxMile).toFixed(1) + 'px'
    if (mi !== lastMi) {
      lastMi = mi
      var km = mi * 1.609344,
        t = $('scaleT')
      t.textContent = mi + (mi === 1 ? ' mile ' : ' miles ')
      t.appendChild(el('small', '', '\u00b7 ' + (km < 10 ? km.toFixed(1) : Math.round(km)) + ' km'))
    }
  }
  var views = Array.prototype.slice.call(document.querySelectorAll('.where button'))
  function showView() {
    var which = cam.s > 4.2 ? 'wide' : 'holy',
      on = null
    views.forEach(function (b) {
      var is = b.dataset.view === which
      b.setAttribute('aria-pressed', is)
      if (is) on = b
    })
    var at = $('whereAt')
    at.style.transform = 'translate3d(' + on.offsetLeft + 'px,0,0)'
    at.style.width = on.offsetWidth + 'px'
  }
  views.forEach(function (b) {
    b.addEventListener('click', function () {
      pick(null)
      leavePassage()
      fly(VIEWS[b.dataset.view], 2000, 0.12)
    })
  })

  /* ---------- places: a dot on the land and a name, the names thinned so none sits on another ---------- */
  var RIVERS = []
  /* the roads: the Roman roads of Itiner-e (atlas/roads.json, CC BY 4.0, built by Anselm V6 Design/atlas/build/roads.py),
     read the first time they are asked for. Off until asked (R, or its box under Places), and put away in any year
     before Rome took the land, 63 BC (Paul, 2026-12-19) */
  var ROADS = null,
    roadsOn = false,
    roadsGet = null,
    ROAD_FROM = -63,
    roadsCr = null
  function roadsLoad() {
    return (
      roadsGet ||
      (roadsGet = load('roads')
        .then(function (d) {
          var list = d.roads.map(function (r) {
            var n = r.p.length / 2,
              w = new Float32Array(n * 2),
              x0 = 1e9,
              x1 = -1e9,
              z0 = 1e9,
              z1 = -1e9
            for (var i = 0; i < n; i++) {
              var x = wx(r.p[i * 2]),
                z = wz(r.p[i * 2 + 1])
              w[i * 2] = x
              w[i * 2 + 1] = z
              if (x < x0) x0 = x
              if (x > x1) x1 = x
              if (z < z0) z0 = z
              if (z > z1) z1 = z
            }
            return { m: r.m, c: r.c, p: r.p, w: w, hk: new Float32Array(n), b: [x0, x1, z0, z1] }
          })
          list.credit = d.credit
          ROADS = list
          stand()
        })
        .catch(function (e) {
          roadsGet = null
          console.error(e)
        }))
    )
  }
  /* a year is in force while the Eras, a book or a journey has set one */
  function roadsEarly() {
    return (show.mode === 'era' || show.mode === 'book') && era.year < ROAD_FROM
  }
  function roadsHere() {
    return roadsOn && !!ROADS && !roadsEarly()
  }
  var PLACES = [],
    STARS = [],
    JOURNEYS = [],
    byId = Object.create(null),
    chosen = null,
    journey = null,
    route = [],
    marks = $('marks')
  /* fol: the stop a journey is being followed to (-1, not following); line.p: how far along the journey or the measure the
     line is drawn, in stops (1e9, all of it); dotsOn: the places shown or put away */
  var fol = -1,
    line = { p: 1e9, tw: null },
    dotsOn = true,
    jui = null
  var STAR = { jerusalem: 1, nazareth: 1, bethlehem: 1, rome: 1 }
  function measuring() {
    return open === 'measure'
  }
  /* straight-line distance over the globe, in km */
  function distKm(a, b) {
    var r = Math.PI / 180,
      dLa = (b.lat - a.lat) * r,
      dLo = (b.lng - a.lng) * r,
      x =
        Math.pow(Math.sin(dLa / 2), 2) +
        Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.pow(Math.sin(dLo / 2), 2)
    return 6371 * 2 * Math.asin(Math.sqrt(x))
  }
  function miles(km) {
    var m = km / 1.609344
    return m < 10 ? m.toFixed(1) : formatNumber(Math.round(m))
  }
  function kms(km) {
    return km < 10 ? km.toFixed(1) : formatNumber(Math.round(km))
  }
  /* bring a set of places into view, clear of the open sheet */
  function fit(stops, ms, near) {
    if (!stops.length) return
    var cy = Math.cos(cam.yaw),
      sy = Math.sin(cam.yaw),
      sp = Math.sin(cam.pitch),
      a0 = 1e9,
      a1 = -1e9,
      b0 = 1e9,
      b1 = -1e9
    stops.forEach(function (p) {
      var a = p.x * cy + p.z * sy,
        b = (p.x * sy - p.z * cy) * sp
      a0 = Math.min(a0, a)
      a1 = Math.max(a1, a)
      b0 = Math.min(b0, b)
      b1 = Math.max(b1, b)
    })
    var side = open && !narrow.matches ? $('sheet').offsetWidth : 0,
      low = open && narrow.matches ? $('sheet').offsetHeight : 0
    var asp = (W - side) / Hh,
      room = (Hh - low) / Hh
    var s = Math.max((a1 - a0) / 2 / asp, (b1 - b0) / 2 / room) * 1.45 + 0.14
    s = Math.min(19, Math.max(near || (stops.length > 1 ? 0.2 : 0.6), s))
    var a = (a0 + a1) / 2 + (side / W) * s * (W / Hh),
      bg = ((b0 + b1) / 2 - (low / Hh) * s) / sp
    fly({ x: cy * a + sy * bg, z: sy * a - cy * bg, s: s }, ms || 1600, 0.08)
  }
  function seen(p) {
    if (show.mode === 'book') return !show.book || (p.scripture_books || []).indexOf(show.book) >= 0
    if (show.mode === 'era' && WHEN) {
      var w = WHEN.places[p.id]
      return !w || (w[0] <= era.year && (w[1] == null || era.year < w[1]))
    }
    return true
  }
  // Measure in the same typeface and sizes used by the DOM. Reserve space for
  // the label backgrounds while keeping the marker centers at their coordinates.
  const largeLabels = $('largeLabels')
  try {
    largeLabels.checked = localStorage.getItem('atlas-large-labels') === 'true'
  } catch {
    // Storage is optional.
  }
  let labelHeight, majorHeight
  function measureLabels() {
    document.documentElement.classList.toggle('large-labels', largeLabels.checked)
    const style = getComputedStyle(document.documentElement)
    const placeSize = parseFloat(style.getPropertyValue('--place-size'))
    const major = parseFloat(style.getPropertyValue('--major-size'))
    const area = parseFloat(style.getPropertyValue('--area-size'))
    labelHeight = Math.ceil(placeSize * 0.6 + 3)
    majorHeight = Math.ceil(major * 0.6 + 5)
    const ctx = document.createElement('canvas').getContext('2d')
    function width(text, size, spacing = 0) {
      ctx.font = '500 ' + size + 'px "Instrument Sans",sans-serif'
      return Math.ceil(ctx.measureText(text).width + text.length * spacing * size)
    }
    for (const p of PLACES) {
      const region = p.category === 'Region' || p.category === 'Geographic'
      p.w = region
        ? width(p.name.toUpperCase(), area, 0.08) + 12
        : width(p.name, p.star ? major : placeSize) + 12
      p.passageWidth = width(p.name, major) + 18
    }
    for (const land of [...ELANDS, ...Object.values(GROUPS)]) {
      if (land.el)
        land.tw =
          width(
            land.el.textContent.toUpperCase(),
            land.el.classList.contains('big') ? major : area,
            0.1
          ) + 10
    }
    dirty = true
  }
  largeLabels.onchange = () => {
    measureLabels()
    try {
      localStorage.setItem('atlas-large-labels', String(largeLabels.checked))
    } catch {
      // Keep the current session's selection when storage is disabled.
    }
  }
  // Leave room for fixed controls, particularly the stacked timeline on phones.
  const controls = document.querySelectorAll(
    '#menu, #quick, #doors, #low .help, #span, #where, .low__pair, #turn, #comparison, #passage'
  )
  function controlBounds() {
    const result = []
    for (const control of controls) {
      const rect = control.getBoundingClientRect()
      if (rect.width && rect.height && getComputedStyle(control).visibility !== 'hidden')
        result.push([rect.left - 3, rect.top - 3, rect.right + 3, rect.bottom + 3])
    }
    return result
  }

  // Keep the path on the terrain. Where several stops project onto one spot,
  // move just the numbered badges and connect them to their actual locations.
  const pinOffsets = [
    [0, 0],
    [0, -32],
    [0, 32],
    [-34, 0],
    [34, 0],
    [-32, -32],
    [32, -32],
    [-32, 32],
    [32, 32],
  ]
  function journeyPins(stops, current, reach, ex, boxes) {
    const pins = new Map()
    if (!stops) return pins
    const sheet = $('sheet').getBoundingClientRect()
    boxes.push([sheet.left, sheet.top, sheet.right, sheet.bottom])
    const occupied = []
    const reached = stops.slice(0, reach + 1)
    if (current) reached.unshift(current)
    for (const p of new Set(reached)) {
      const anchor = toScreen(p.x, (p.hk * ex) / KM, p.z)
      const [x, y] = anchor
      if (x < 0 || x > W || y < 0 || y > Hh) continue
      const numbers = journey.nums[p.id].filter((n) => n <= reach + 1).join(' · ')
      const half = Math.max(13, numbers.length * 3.65 + 8)
      let point = anchor
      for (const [dx, dy] of pinOffsets) {
        const a = x + dx,
          b = y + dy
        if (a < half || a > W - half || b < 14 || b > Hh - 14) continue
        if (
          boxes.some(
            ([l, t, r, bottom]) => a + half > l && a - half < r && b + 14 > t && b - 14 < bottom
          )
        )
          continue
        if (occupied.some(([u, v, w]) => Math.abs(a - u) < half + w && Math.abs(b - v) < 28))
          continue
        if (dx || dy) point = [a, b]
        break
      }
      occupied.push([...point, half])
      pins.set(p, { anchor, point, numbers })
    }
    return pins
  }
  function place() {
    var ex = exag(),
      boxes = controlBounds(),
      pad = 6,
      shown = 0,
      areas = []
    $('north').firstElementChild.style.transform = 'rotate(' + (-cam.yaw * 180) / Math.PI + 'deg)'
    showView()
    measure()
    var meas = measuring(),
      jst = journey ? jStops(journey) : null,
      cur = jst && fol >= 0 ? jst[fol] : null
    /* on a journey each stop carries its number, or its numbers where the road comes back through it (Paul, 2026-12-19:
       "some way to show exactly what the order was"); while the line is still being drawn, only the stops it has reached */
    var reach = jst
      ? fol >= 0
        ? jst.length - 1
        : Math.floor(Math.min(line.p, jst.length - 1) + 1e-6)
      : -1
    function onWay(p) {
      return meas ? route.indexOf(p) >= 0 : !!(jst && journey.nums[p.id])
    }
    /* with the places put away, only the place chosen and the stops of a journey or a measure stay */
    function away(p) {
      return !focusPlaces && !dotsOn && p !== chosen && !onWay(p)
    }
    /* where every dot stands now, so that no name is laid across another place's dot */
    var dots = []
    const pins = journeyPins(jst, cur, reach, ex, boxes)
    const pinPoints = Array.from(pins.values(), (pin) => pin.point)
    const grid = new Set()
    const spacing =
      $('allDots').checked || cam.s < 0.48 ? 0 : Math.min(36, Math.round(9 + cam.s * 6))
    PLACES.forEach(function (p) {
      p.sn = focusPlaces ? focusPlaces.includes(p) : p === chosen || onWay(p) || seen(p)
      p.el.classList.toggle('match', !!focusPlaces && p.sn)
      if (!p.sn || away(p)) return
      var q = pins.get(p)?.point ?? toScreen(p.x, (p.hk * ex) / KM, p.z)
      if (
        spacing &&
        jst &&
        !onWay(p) &&
        pinPoints.some(([x, y]) => Math.abs(q[0] - x) < 44 && Math.abs(q[1] - y) < 30)
      ) {
        p.sn = false
        return
      }
      if (spacing && !focusPlaces && !p.star && p !== chosen && !onWay(p)) {
        const cell = Math.round(q[0] / spacing) + ',' + Math.round(q[1] / spacing)
        if (grid.has(cell)) {
          p.sn = false
          return
        }
        grid.add(cell)
      }
      if (q[0] > -40 && q[0] < W + 40 && q[1] > -20 && q[1] < Hh + 20) dots.push(q[0], q[1], p.rank)
    })
    var order = STARS.concat(
        PLACES.filter(function (p) {
          return !p.star
        })
      ),
      lead = meas ? route : jst ? (cur ? [cur] : []).concat(jst) : []
    if (focusPlaces)
      lead = focusPlaces
        .slice()
        .sort(
          (a, b) =>
            Number(['Region', 'Geographic'].includes(a.category)) -
            Number(['Region', 'Geographic'].includes(b.category))
        )
    lead = lead.filter(function (p, i) {
      return lead.indexOf(p) === i
    })
    ;(lead.length
      ? lead.concat(
          order.filter(function (p) {
            return lead.indexOf(p) < 0
          })
        )
      : order
    ).forEach(function (p) {
      var y = (p.hk * ex) / KM,
        s = pins.get(p)?.point ?? toScreen(p.x, y, p.z)
      p.sx = s[0]
      p.sy = s[1]
      var vis = s[0] > -40 && s[0] < W + 40 && s[1] > -20 && s[1] < Hh + 20
      var keep = vis,
        n = ''
      if (meas) {
        var ri = route.indexOf(p)
        if (ri >= 0) n = String(ri + 1)
      } else if (pins.has(p)) n = pins.get(p).numbers
      if (p.n !== n) {
        p.n = n
        p.el.classList.toggle('num', !!n)
        var ic = p.el.firstChild
        if (n) ic.setAttribute('data-n', n)
        ic.style.marginLeft = n.length > 2 ? (5 - (n.length * 7.3 + 12) / 2).toFixed(1) + 'px' : ''
      }
      p.el.classList.toggle('jn', !!n && !meas)
      p.el.classList.toggle('cur', p === cur)
      p.el.classList.toggle('off', !keep)
      p.el.classList.remove('dot-only')
      if (!keep) return
      var tf = 'translate(' + s[0].toFixed(1) + 'px,' + s[1].toFixed(1) + 'px)',
        lab = false
      /* a place the book does not name, or one not standing in the year, or one put away, fades where it is and takes no room */
      var hd = away(p)
      p.el.classList.toggle('gone', !p.sn)
      p.el.classList.toggle('hid', hd)
      if (!p.sn || hd) {
        p.el.style.transform = tf + (p.el.classList.contains('left') ? ' translateX(-100%)' : '')
        return
      }
      if (focusPlaces && (p.category === 'Region' || p.category === 'Geographic')) {
        const limit = W - (narrow.matches ? 0 : card.offsetWidth + 44)
        const width = p.w + 6
        const x = Math.max(6, Math.min(limit - width - 6, s[0] - width / 2))
        const y = [0, -32, 32, -58, 58]
          .map((offset) => s[1] + offset)
          .find(
            (v) =>
              v > 89 &&
              v < Hh - 36 &&
              !boxes.some(
                (o) =>
                  x < o[2] && x + width > o[0] && v - labelHeight < o[3] && v + labelHeight > o[1]
              )
          )
        p.el.classList.toggle('hid', y == null)
        if (y != null) {
          p.el.classList.remove('left', 'small')
          p.el.classList.add('lab')
          p.el.style.transform = 'translate(' + x + 'px,' + y + 'px)'
          boxes.push([x, y - labelHeight, x + width, y + labelHeight])
        }
        return
      }
      if ((p.star || focusPlaces) && !n) {
        // Try both sides and then move just the label up or down. The marker
        // stays at the same coordinates even when the names have to stack.
        const [x, y] = s
        const width = focusPlaces ? p.passageWidth : p.w
        const gap = p.star ? 19 : 14
        const others = (focusPlaces || STARS)
          .filter((q) => q !== p && q.sn && q.category !== 'Region' && q.category !== 'Geographic')
          .map((q) => toScreen(q.x, (q.hk * ex) / KM, q.z))
        const step = 2 * majorHeight + 2
        let placement
        for (const dy of [0, -step, step, -2 * step, 2 * step]) {
          const top = y + dy - majorHeight
          const bottom = y + dy + majorHeight
          if (top < 3 || bottom > Hh - 3) continue
          for (const left of [false, true]) {
            const natural = left ? x - width - gap : x + gap
            const start = dy ? Math.max(4, Math.min(W - width - 4, natural)) : natural
            const end = start + width
            const dx = start - natural
            if (start < 4 || end > W - 4 || Math.abs(dx) > gap + width / 2) continue
            if (
              others.some(
                ([px, py]) => px > start - 12 && px < end + 12 && py > top - 12 && py < bottom + 12
              )
            )
              continue
            if (
              boxes.some(
                ([l, t, r, b]) => start < r + pad && end > l - pad && top < b && bottom > t
              )
            )
              continue
            placement = { left, dx, dy, rect: [start, top, end, bottom] }
            break
          }
          if (placement) break
        }
        boxes.push([x - 11, y - 11, x + 11, y + 11])
        if (!placement) {
          p.el.classList.add('dot-only')
          p.el.classList.remove('left')
          p.el.style.transform = tf
          return
        }
        const reach = placement.left ? -gap : gap
        p.el.style.setProperty('--label-x', placement.dx + 'px')
        p.el.style.setProperty('--label-y', placement.dy + 'px')
        p.el.style.setProperty('--leader-length', Math.hypot(reach, placement.dy) + 'px')
        p.el.style.setProperty('--leader-angle', Math.atan2(placement.dy, reach) + 'rad')
        boxes.push(placement.rect)
        p.el.classList.toggle('left', placement.left)
        if (placement.left) tf += ' translateX(-100%)'
        p.el.style.transform = tf
        p.el.classList.add('lab')
        p.el.classList.remove('small')
        shown++
        return
      }
      p.el.classList.remove('left')
      p.el.style.transform = tf
      {
        var free = p === chosen || p === cur || (!!n && meas),
          w = p.w + 24 + (n.length > 2 ? (n.length * 7.3 - 10) / 2 : 0),
          bx = [s[0] - 8, s[1] - labelHeight, s[0] + w, s[1] + labelHeight],
          hit = !free && (bx[0] < 0 || bx[2] > W || bx[1] < 0 || bx[3] > Hh)
        if (!free)
          for (var i = 0; i < boxes.length; i++) {
            var q = boxes[i]
            if (bx[0] < q[2] + pad && bx[2] > q[0] - pad && bx[1] < q[3] + 2 && bx[3] > q[1] - 2) {
              hit = true
              break
            }
          }
        if (!hit && !free)
          for (var k = 0; k < dots.length; k += 3) {
            if (
              dots[k + 2] !== p.rank &&
              dots[k] > bx[0] + 2 &&
              dots[k] < bx[2] + 4 &&
              dots[k + 1] > bx[1] + 1 &&
              dots[k + 1] < bx[3] - 1
            ) {
              hit = true
              break
            }
          }
        if (!hit) {
          boxes.push(bx)
          lab = true
          shown++
          if (!n && (p.category === 'Region' || p.category === 'Geographic')) areas.push([bx, p])
        }
        if (n && !lab) boxes.push([s[0] - 14, s[1] - 14, s[0] + 14, s[1] + 14])
      }
      if (!lab && !n && (p.category === 'Region' || p.category === 'Geographic'))
        p.el.classList.add('hid')
      p.el.classList.toggle('lab', lab)
      p.el.classList.toggle('small', !lab)
    })
    landNames(ex, areas, boxes)
    // The modern layer sits below the pins, including those without names.
    if ($('modern').checked) {
      for (let k = 0; k < dots.length; k += 3) {
        const x = dots[k],
          y = dots[k + 1]
        boxes.push([x - 6, y - 6, x + 6, y + 6])
      }
    }
    drawPaths(ex, boxes, pins)
  }
  /* a journey: a line laid over the hills from place to place */
  function drawPaths(ex, boxes, pins) {
    var pc = $('paths'),
      c = pc.getContext('2d')
    c.setTransform(DPR, 0, 0, DPR, 0, 0)
    c.clearRect(0, 0, W, Hh)
    /* the roads, under the rivers: solid where Itiner-e knows the course, dashed where it conjectures it, dotted where the
       road itself is a guess; the lesser roads only when close enough to tell them apart. The credit shows while any is drawn */
    var cr = false
    if (roadsHere()) {
      var gx0 = 1e9,
        gx1 = -1e9,
        gz0 = 1e9,
        gz1 = -1e9,
        mg = 0.5 + cam.s * 0.1,
        zf = Math.min(1.5, Math.max(0.75, 1.15 / Math.pow(cam.s, 0.22))),
        far = cam.s > 4.5
      ;[ground(0, 0), ground(W, 0), ground(0, Hh), ground(W, Hh)].forEach(function (g) {
        gx0 = Math.min(gx0, g[0] - mg)
        gx1 = Math.max(gx1, g[0] + mg)
        gz0 = Math.min(gz0, g[1] - mg)
        gz1 = Math.max(gz1, g[1] + mg)
      })
      c.lineJoin = 'round'
      ;[1, 0].forEach(function (m) {
        ;[0, 1, 2].forEach(function (cg) {
          var any = false
          c.beginPath()
          ROADS.forEach(function (r) {
            var b = r.b
            if (
              r.m !== m ||
              r.c !== cg ||
              (far && !m) ||
              b[1] < gx0 ||
              b[0] > gx1 ||
              b[3] < gz0 ||
              b[2] > gz1
            )
              return
            any = true
            for (var i = 0; i < r.w.length; i += 2) {
              var p = toScreen(r.w[i], (Math.max(0, r.hk[i >> 1]) * ex) / KM, r.w[i + 1])
              if (i) c.lineTo(p[0], p[1])
              else c.moveTo(p[0], p[1])
            }
          })
          if (!any) return
          cr = true
          var wdt = (m ? 1.7 : 1.05) * zf
          c.setLineDash([])
          c.lineCap = 'round'
          c.lineWidth = wdt + 1.8
          c.strokeStyle = 'rgba(255,250,242,.42)'
          c.stroke()
          c.setLineDash(cg === 0 ? [] : cg === 1 ? [6 * zf, 4 * zf] : [0.1, 3.6 * zf])
          c.lineCap = cg === 1 ? 'butt' : 'round'
          c.lineWidth = wdt
          c.strokeStyle = 'rgba(32,31,26,.74)'
          c.stroke()
        })
      })
      c.setLineDash([])
      c.lineCap = 'round'
    }
    if (roadsCr !== cr) {
      roadsCr = cr
      $('roadCredit').hidden = !cr
    }
    $('roadsBox').classList.toggle('wait', roadsOn && roadsEarly())
    /* the rivers: lines of water laid in the valleys (atlas/rivers.json, traced over this same land) */
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.setLineDash([])
    RIVERS.forEach(function (r) {
      if (!r.big && cam.s > 4.5) return
      var wdt = (r.big ? 3.4 : 2.1) * Math.min(1.5, Math.max(0.75, 1.15 / Math.pow(cam.s, 0.22)))
      c.beginPath()
      for (var i = 0; i < r.w.length; i += 2) {
        var p = toScreen(r.w[i], (Math.max(0, r.hk[i >> 1]) * ex) / KM, r.w[i + 1])
        if (i) c.lineTo(p[0], p[1])
        else c.moveTo(p[0], p[1])
      }
      c.lineWidth = wdt + 2
      c.strokeStyle = 'rgba(40,70,84,.28)'
      c.stroke()
      c.lineWidth = wdt
      c.strokeStyle = '#5c9cb2'
      c.stroke()
    })
    var stops = journey ? jStops(journey) : measuring() ? route : [],
      pth = [],
      done = []
    modern(c, at, W, Hh, cam.s, boxes, largeLabels.checked)
    if (stops.length < 2) return
    /* the line is drawn out from the first stop as far as line.p, the way the journey went; the road still ahead of a
       journey being followed lies faint under it */
    var L = stops.length - 1,
      P = Math.max(0, Math.min(L, line.p))
    function at(lo, la) {
      return toScreen(wx(lo), (Math.max(0, heightKm(lo, la)) * ex) / KM, wz(la))
    }
    for (var i = 0; i < L; i++) {
      var a = stops[i],
        b = stops[i + 1],
        n = Math.max(8, Math.min(90, Math.round(Math.hypot(b.lng - a.lng, b.lat - a.lat) * 14)))
      for (var k = 0; k <= n; k++) {
        var t = k / n,
          q = at(a.lng + (b.lng - a.lng) * t, a.lat + (b.lat - a.lat) * t)
        pth.push(q)
        if (i + t <= P + 1e-9) done.push(q)
      }
      if (i < P && P < i + 1) {
        var f = P - i
        done.push(at(a.lng + (b.lng - a.lng) * f, a.lat + (b.lat - a.lat) * f))
      }
    }
    function stroke(pts, w, col, dash) {
      if (pts.length < 2) return
      c.beginPath()
      pts.forEach(function (p, i) {
        if (i) c.lineTo(p[0], p[1])
        else c.moveTo(p[0], p[1])
      })
      c.lineWidth = w
      c.strokeStyle = col
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.setLineDash(dash || [])
      c.stroke()
    }
    var dash = journey ? [2, 9] : []
    if (journey && fol >= 0 && P < L) {
      stroke(pth, 7, 'rgba(255,250,242,.38)')
      stroke(pth, 3, 'rgba(156,59,28,.3)', dash)
    }
    stroke(done, 7, 'rgba(255,250,242,.85)')
    stroke(done, 3, '#9c3b1c', dash)
    for (const { anchor, point } of pins.values()) {
      if (anchor === point) continue
      stroke([anchor, point], 4, '#fffaf2')
      stroke([anchor, point], 1.5, '#9c3b1c')
    }
  }

  /* ---------- the sheet ---------- */
  var GROUPS = {}
  var ERAS = null,
    ELANDS = [],
    eraUI = null,
    era = {
      on: false,
      asked: false,
      year: -1350,
      key: '',
      shown: '',
      front: 0,
      mix: 0,
      fade: 0,
      alpha: 0,
      flown: null,
      tween: null,
    }
  var WHEN = null,
    show = {
      mode: 'all',
      book: null,
      was: 'all',
    } /* which places are shown: all of them, those a book names, or those standing in the year */
  var NAMES = {
      eras: 'Eras',
      books: 'Books',
      places: 'Places',
      journeys: 'Journeys',
      measure: 'Measure',
      search: 'Search',
      place: 'Place',
    },
    open = null
  var doors = Array.prototype.slice.call(document.querySelectorAll('.door'))
  function slide() {
    var at = $('doorsAt'),
      on = doors.filter(function (d) {
        return d.getAttribute('aria-expanded') === 'true'
      })[0]
    if (!on) {
      at.classList.remove('on')
      return
    }
    at.style.transform = 'translate3d(' + on.offsetLeft + 'px,0,0)'
    at.style.width = on.offsetWidth + 'px'
    at.classList.add('on')
  }
  function page(nodes, dir) {
    var b = $('sheetBody'),
      p = el('div', 'pg ' + (dir || 'fwd'))
    nodes.forEach(function (n) {
      if (n) p.appendChild(n)
    })
    b.innerHTML = ''
    b.appendChild(p)
    b.scrollTop = 0
  }
  function placeRow(p) {
    var b = el('button', 'lrow')
    b.type = 'button'
    var s = el('span', '', p.name)
    s.appendChild(
      el(
        'small',
        '',
        p.category +
          (p.references.length
            ? ' · ' +
              formatNumber(p.references.length) +
              (p.references.length === 1 ? ' verse' : ' verses')
            : '')
      )
    )
    b.appendChild(s)
    b.appendChild(el('em', '', '→'))
    b.addEventListener('click', function () {
      pick(p)
    })
    return b
  }

  let verseText
  function showReferences(place, list) {
    if (!place.references.length) return
    list.appendChild(el('h4', '', 'Where it is named · KJV'))
    verseText ??= load('verses')
    verseText
      .then((verses) => {
        if (chosen !== place) return
        let start = 0
        const more = el('button', 'act soft', 'Show more verses')
        function renderBatch() {
          more.remove()
          for (const ref of place.references.slice(start, start + 60)) {
            const link = el('a', 'vrow')
            const heading = /^Psalm (\d+) \(heading\)$/.exec(ref)
            link.href = heading
              ? '/bible?book=psalms&chapter=' + heading[1]
              : '/bible?reference=' +
                encodeURIComponent(ref) +
                '&translation=kjv#verse-' +
                ref.split(':')[1]
            link.append(
              el('small', '', ref),
              el('span', '', heading ? 'Open this psalm' : verses[ref])
            )
            list.appendChild(link)
          }
          start += 60
          if (start < place.references.length) list.appendChild(more)
        }
        more.onclick = renderBatch
        renderBatch()
      })
      .catch(() => {
        verseText = null
        list.appendChild(
          el('p', 'd', 'Verse previews are unavailable. Reopen the place to try again.')
        )
      })
  }
  function showPlace(p, from, returnToPassage) {
    /* the way back: to the list the place was opened from; with a book chosen, to that book and its whole map */
    var inBook = from === 'books' && show.mode === 'book' && show.book
    var back = el(
      'button',
      'back',
      returnToPassage ? passage.reference : inBook ? show.book : NAMES[from] || 'Places'
    )
    back.type = 'button'
    back.addEventListener('click', function () {
      if (returnToPassage) {
        resumePassage()
        return
      }
      pick(null)
      setOpen(from || 'places')
      tab(from || 'places', 'bak')
      if (inBook) {
        var at = PLACES.filter(function (q) {
          return seen(q) && (q.category === 'City' || q.category === 'Mountain')
        })
        if (at.length) fit(at, 1500)
      }
    })
    var meta = el('div', 'meta')
    function cell(k, v) {
      if (!v) return
      var d = el('div')
      d.appendChild(el('small', '', k))
      d.appendChild(el('b', '', v))
      meta.appendChild(d)
    }
    cell('Kind', p.category)
    cell(
      'In Scripture',
      p.references.length
        ? formatNumber(p.references.length) + (p.references.length === 1 ? ' verse' : ' verses')
        : ''
    )
    cell('First named', p.references[0])
    cell('Last named', p.references.at(-1))
    var list = el('div')
    var from1 = el('button', 'act', 'Measure from here')
    from1.type = 'button'
    from1.addEventListener('click', function () {
      route = []
      addStop(p)
    })
    page([
      back,
      el('h3', '', p.name),
      p.description ? el('p', 'd', p.description) : null,
      p.uncertain
        ? el(
            'p',
            'd',
            /^Traditional site/i.test(p.description)
              ? 'Traditional identification · disputed location.'
              : 'Proposed site · location uncertain.'
          )
        : null,
      meta.children.length ? meta : null,
      p.id === 'jerusalem'
        ? cityStudy((y) => {
            if (!ERAS) return
            era.tween = null
            setMode('era')
            setYear(y)
          })
        : null,
      from1,
      profile(
        p,
        p.references.find((r) =>
          passage?.verses.some(
            (v) =>
              v.places.includes(p.id) &&
              r === passage.reference.split(':')[0].replace(/^Psalms /, 'Psalm ') + ':' + v.number
          )
        ) || p.references.find((r) => r.includes(':')),
        passage?.reference
      ),
      list,
    ])

    const journeys = JOURNEYS.filter((j) => j.ids.includes(p.id))
    if (journeys.length)
      list.append(el('h4', '', 'Journeys through here'), ...journeys.map(journeyRow))

    showReferences(p, list)
  }
  var cameFrom = null
  function pick(p) {
    if (chosen) chosen.el.classList.remove('on')
    chosen = p
    if (!p) {
      dirty = true
      return
    }
    const fromPassage = !!focusPlaces
    if (fromPassage) cameFrom = 'places'
    p.el.classList.add('on')
    endJourney()
    /* a place opened from another place, or from the map with the sheet shut, keeps the way back it had; a chosen book is always the way back */
    var from =
      show.mode === 'book' && show.book
        ? 'books'
        : open && open !== 'place'
          ? open
          : cameFrom || 'places'
    cameFrom = from
    setOpen('place')
    showPlace(p, from, fromPassage)
    // Center the selected place in the area above or beside the open panel.
    const scale = Math.min(cam.s, p.category === 'Region' ? 2.2 : 0.62)
    fit([p], 1500, scale)
    dirty = true
  }
  /* a journey slides the line of time to its year, with the borders of that day (Paul, 2026-12-18: "the date range slides
     to the right place when you select the trip"). The traditional dates; some are debated. A chosen book keeps its own year. */
  var JYEAR = {
    abraham_call: -2091,
    exodus: -1446,
    davids_rise: -1010,
    elijah: -860,
    exile: -586,
    return_exile: -538,
    nativity: -5,
    passion: 30,
    paul_1: 47,
    paul_2: 50,
    paul_3: 54,
    journey_rome: 60,
  }
  /* a journey's stops in order, and the numbers each place carries on it */
  function jStops(j) {
    if (!j.st) {
      j.st = j.ids
        .map(function (i) {
          return byId[i]
        })
        .filter(Boolean)
      j.nums = {}
      j.st.forEach(function (p, i) {
        ;(j.nums[p.id] = j.nums[p.id] || []).push(i + 1)
      })
    }
    return j.st
  }
  function lineTo(to, ms, from) {
    line.tw = { from: from == null ? line.p : from, to: to, t0: performance.now(), ms: ms }
    dirty = true
  }
  function endJourney() {
    if (journey?.figure) syncFigureLink(null)
    jui?.guide?.dispose()
    journey = null
    fol = -1
    jui = null
    line.p = 1e9
    line.tw = null
    dirty = true
  }
  function syncFigureLink(trip) {
    if (params.has('ref') || params.has('place') || params.has('book')) return
    const url = new URL(location.href)
    url.searchParams.delete('figure')
    url.searchParams.delete('journey')
    if (trip) {
      const routes = JOURNEYS.filter((j) => j.figure === trip.figure)
      url.searchParams.set('figure', trip.figure)
      if (routes.length > 1) url.searchParams.set('journey', routes.indexOf(trip))
    }
    history.replaceState(history.state, '', url)
  }
  function journeyRow(j) {
    const button = action('', () => walk(j), 'lrow')
    const title = el('span', '', j.name)
    title.append(el('small', '', j.era + ' · ' + formatNumber(j.ids.length) + ' stops'))
    button.append(title, el('em', '', '→'))
    return button
  }
  function journeyList(dir) {
    const input = el('input', 'find')
    input.type = 'search'
    input.placeholder = 'Find a person or journey'
    input.setAttribute('aria-label', input.placeholder)
    const results = el('div')
    function filter() {
      const q = input.value.trim().toLowerCase()
      const matches = JOURNEYS.filter((j) => (j.name + ' ' + j.era).toLowerCase().includes(q))
      results.replaceChildren()
      if (!matches.length) results.append(el('p', 'none', 'No journeys found.'))
      for (const [heading, routes] of [
        ['Biblical figures', matches.filter((j) => j.figure)],
        ['Atlas routes', matches.filter((j) => !j.figure)],
      ]) {
        if (routes.length) results.append(el('h4', '', heading), ...routes.map(journeyRow))
      }
    }
    input.addEventListener('input', filter)
    filter()
    page([input, results], dir)
  }
  function walk(j) {
    if (chosen) {
      chosen.el.classList.remove('on')
      chosen = null
    }
    endJourney()
    journey = j
    if (j.figure) syncFigureLink(j)
    var st = jStops(j)
    setOpen('journeys')
    journeyPage(j)
    /* the line draws itself from the first stop to the last, the numbers coming as it reaches them */
    fit(st, 1800)
    line.p = 0
    lineTo(st.length - 1, Math.min(4200, 900 + 240 * (st.length - 1)), 0)
    dirty = true
    showJourneyYear(j)
  }
  function showJourneyYear(j) {
    var y = j.year
    if (ERAS && y != null && show.mode !== 'book') {
      setMode('era')
      era.flown = ERAS.periods[periodAt(y)].id
      goYear(y)
    } /* the journey's frame stands; the period's does not take over */
  }
  /* Follow: the map goes to the next stop, framing the leg just travelled, and the line is drawn along it as it goes */
  function follow(i) {
    if (!journey) return
    var st = jStops(journey),
      L = st.length - 1
    i = Math.max(0, Math.min(L, i))
    var from = fol < 0 ? Math.max(0, i - 1) : Math.min(line.p, L)
    fol = i
    fit(
      i ? [st[i - 1], st[i]] : [st[0], st[1] || st[0]],
      1500,
      1.5
    ) /* no closer than about 20 miles: past the Holy Land the land is drawn coarser */
    lineTo(i, 1500, from)
    syncFollow()
    dirty = true
  }
  function followEnd() {
    if (!journey) return
    var st = jStops(journey)
    fol = -1
    lineTo(st.length - 1, 900, Math.min(line.p, st.length - 1))
    fit(st, 1600)
    syncFollow()
    dirty = true
  }
  function journeyPage(j, dir) {
    jui?.guide?.dispose()
    var st = jStops(j),
      u = (jui = { j: j }),
      y = j.year
    var bk = el('button', 'back', 'Journeys')
    bk.type = 'button'
    bk.addEventListener('click', function () {
      endJourney()
      tab('journeys', 'bak')
    })
    var meta = el('div', 'meta')
    ;[
      ['Year', y != null ? yearText(y) : ''],
      ['Stops', String(st.length)],
    ].forEach(function (c) {
      if (!c[1]) return
      var d = el('div')
      d.appendChild(el('small', '', c[0]))
      d.appendChild(el('b', '', c[1]))
      meta.appendChild(d)
    })
    u.ctl = el('div', 'follow')
    u.go = el('button', 'act', 'Follow the journey')
    u.go.type = 'button'
    u.go.addEventListener('click', function () {
      follow(0)
    })
    u.prev = el('button', 'fb', 'Previous')
    u.prev.type = 'button'
    u.prev.addEventListener('click', function () {
      follow(fol - 1)
    })
    u.at = el('div', 'fat')
    u.next = el('button', 'fb', 'Next')
    u.next.type = 'button'
    u.next.addEventListener('click', function () {
      follow(fol + 1)
    })
    ;[u.go, u.prev, u.at, u.next].forEach(function (n) {
      u.ctl.appendChild(n)
    })
    u.all = el('button', 'act soft', 'Show the whole journey')
    u.all.type = 'button'
    u.all.style.margin = '0 0 18px'
    u.all.addEventListener('click', followEnd)
    u.guide = guide(j, st, follow, distKm)
    u.rows = st.map(function (p, i) {
      var r = el('button', 'stop')
      r.type = 'button'
      r.appendChild(el('u', '', String(i + 1)))
      const stop = j.stops?.[i]
      const title = el('span', '', stop?.label ?? p.name)
      if (stop) title.append(el('small', '', stop.ref))
      r.appendChild(title)
      r.addEventListener('click', function () {
        follow(i)
      })
      return r
    })
    page(
      [
        bk,
        el('h3', '', j.name),
        j.era ? el('p', 'd', j.era) : null,
        meta,
        u.ctl,
        u.guide.panel,
        u.all,
        el('p', 'd', 'Illustrative route. Dates, paths and some sites are debated.'),
        el('h4', '', 'Stops'),
      ].concat(u.rows),
      dir
    )
    syncFollow()
  }
  function syncFollow() {
    var u = jui
    if (!u || u.j !== journey || !u.ctl.isConnected) return
    var on = fol >= 0,
      st = jStops(journey)
    u.ctl.classList.toggle('on', on)
    u.go.hidden = on
    u.prev.hidden = u.at.hidden = u.next.hidden = u.all.hidden = !on
    if (on) {
      u.prev.disabled = fol === 0
      u.next.disabled = fol === st.length - 1
      u.at.innerHTML = ''
      u.at.appendChild(el('small', '', fol + 1 + ' of ' + st.length))
      u.at.appendChild(document.createTextNode(journey.stops?.[fol].label ?? st[fol].name))
    }
    u.rows.forEach(function (r, i) {
      r.classList.toggle('on', i === fol)
    })
    u.guide.update(fol)
    if (on) $('sheetBody').scrollTop = Math.max(0, u.ctl.offsetTop - u.ctl.parentElement.offsetTop)
    stuck()
  }
  /* the Follow bar has no box; only while stops pass under it does a soft glass come up behind it */
  function stuck() {
    var u = jui,
      b = $('sheetBody')
    if (!u || !u.ctl.isConnected) return
    u.ctl.classList.toggle(
      'stuck',
      u.ctl.classList.contains('on') &&
        b.scrollTop > 0 &&
        u.ctl.getBoundingClientRect().top - b.getBoundingClientRect().top < 1
    )
  }
  $('sheetBody').addEventListener('scroll', stuck, { passive: true })
  function tab(name, dir) {
    if (name === 'places') {
      var kinds = ['City', 'Region', 'Mountain', 'Geographic'],
        labels = {
          City: 'Cities and towns',
          Region: 'Lands and regions',
          Mountain: 'Mountains',
          Geographic: 'Waters and wilderness',
        }
      page(
        [
          savedPlaces(PLACES, pick),
          ...kinds.map(function (k) {
            var n = PLACES.filter(function (p) {
              return p.category === k
            })
            if (!n.length) return null
            var b = el('button', 'lrow')
            b.type = 'button'
            var s = el('span', '', labels[k])
            s.appendChild(el('small', '', formatNumber(n.length) + ' places'))
            b.appendChild(s)
            b.appendChild(el('em', '', '→'))
            b.addEventListener('click', function () {
              var back = el('button', 'back', 'Places')
              back.type = 'button'
              back.addEventListener('click', function () {
                tab('places', 'bak')
              })
              page(
                [back, el('h3', '', labels[k])].concat(
                  n
                    .slice()
                    .sort(function (a, c) {
                      return a.name < c.name ? -1 : 1
                    })
                    .map(placeRow)
                )
              )
            })
            return b
          }),
        ],
        dir
      )
    } else if (name === 'journeys') {
      if (journey) {
        journeyPage(journey, dir)
        return
      }
      journeyList(dir)
    } else if (name === 'measure') {
      sharpen()
      endJourney()
      var add = el('input', 'find')
      add.type = 'text'
      add.placeholder = route.length ? 'Add another place' : 'Add a place'
      add.setAttribute('aria-label', 'Add a place to measure')
      add.autocomplete = 'off'
      var found = el('div'),
        body = el('div')
      add.addEventListener('input', function () {
        var q = add.value.trim().toLowerCase()
        found.innerHTML = ''
        body.hidden = !!q
        if (!q) return
        var hits = PLACES.filter(function (p) {
          return (
            route.indexOf(p) < 0 &&
            (p.name + ' ' + (p.aliases || []).join(' ')).toLowerCase().indexOf(q) >= 0
          )
        })
        if (!hits.length) found.appendChild(el('p', 'none', 'No place by that name.'))
        hits.slice(0, 30).forEach(function (p) {
          var b = el('button', 'lrow')
          b.type = 'button'
          var sp = el('span', '', p.name)
          sp.appendChild(el('small', '', p.category))
          b.appendChild(sp)
          b.appendChild(el('em', '', '+'))
          b.addEventListener('click', function () {
            addStop(p)
          })
          found.appendChild(b)
        })
      })
      if (!route.length)
        body.appendChild(
          el(
            'p',
            'd',
            'Choose two or more places, here or on the map. The distance between them is measured in a straight line.'
          )
        )
      var total = 0
      route.forEach(function (p, i) {
        var row = el('div', 'stop')
        row.appendChild(el('u', '', i + 1))
        var sp = el('span', '', p.name)
        if (i) {
          var km = distKm(route[i - 1], p)
          total += km
          sp.appendChild(
            el(
              'small',
              '',
              miles(km) + ' miles \u00b7 ' + kms(km) + ' km from ' + route[i - 1].name
            )
          )
        }
        row.appendChild(sp)
        var x = el('button')
        x.type = 'button'
        x.setAttribute('aria-label', 'Remove ' + p.name)
        x.addEventListener('click', function () {
          route.splice(route.indexOf(p), 1)
          tab('measure')
          if (route.length > 1) fit(route, 1200)
          dirty = true
        })
        row.appendChild(x)
        body.appendChild(row)
      })
      if (route.length === 1) body.appendChild(el('p', 'd', 'Now choose a second place.'))
      if (route.length > 1) {
        var t = el('div', 'total')
        t.appendChild(
          el(
            'small',
            '',
            route.length === 2
              ? 'Distance'
              : 'Whole route, ' + formatNumber(route.length) + ' places'
          )
        )
        var big = el('b', '', miles(total) + ' miles')
        big.appendChild(el('i', '', kms(total) + ' km'))
        t.appendChild(big)
        body.append(t, elevation(route, total, distKm, heightKm))
      }
      if (route.length) {
        var clr = el('button', 'act soft', 'Start over')
        clr.type = 'button'
        clr.addEventListener('click', function () {
          route = []
          tab('measure')
          dirty = true
        })
        body.appendChild(clr)
      }
      page([add, found, body], dir)
      dirty = true
    } else if (name === 'eras') {
      erasPage(dir)
    } else if (name === 'books') {
      booksPage(dir)
    } else if (name === 'search') {
      var inp = el('input', 'find')
      inp.type = 'text'
      inp.placeholder = 'Find a place'
      inp.setAttribute('aria-label', 'Find a place')
      inp.autocomplete = 'off'
      var out = el('div')
      inp.addEventListener('input', function () {
        var q = inp.value.trim().toLowerCase()
        out.innerHTML = ''
        if (!q) return
        var hits = PLACES.filter(function (p) {
          return (p.name + ' ' + (p.aliases || []).join(' ')).toLowerCase().indexOf(q) >= 0
        })
        if (!hits.length) out.appendChild(el('p', 'none', 'No place by that name.'))
        hits.slice(0, 40).forEach(function (p) {
          out.appendChild(placeRow(p))
        })
      })
      page([inp, out], dir)
      if (!narrow.matches)
        setTimeout(function () {
          inp.focus()
        }, 500)
    }
  }
  /* ---------- the periods: the lands of a year, laid on the ground in colour (atlas/eras.json, drawn by hand) ---------- */
  function ovTex() {
    var t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  function periodAt(y) {
    var P = ERAS.periods
    for (var i = 0; i < P.length; i++) if (y < P[i].t) return i
    return P.length - 1
  }
  function fracOf(y) {
    var i = periodAt(y),
      p = ERAS.periods[i]
    return (i + Math.min(1, Math.max(0, (y - p.f) / (p.t - p.f)))) / ERAS.periods.length
  }
  function yearOf(fr) {
    var n = ERAS.periods.length,
      x = Math.min(0.99999, Math.max(0, fr)) * n,
      i = Math.floor(x),
      p = ERAS.periods[i]
    return p.f + (x - i) * (p.t - p.f)
  }
  function yearText(y) {
    if (y >= -0.5) return 'AD ' + Math.max(1, Math.round(y))
    var a = -y
    return a > 930
      ? 'c. ' + formatNumber(Math.round(a / 10) * 10) + ' BC'
      : Math.max(1, Math.round(a)) + ' BC'
  }
  function living() {
    var y = era.year
    return ELANDS.filter(function (l) {
      return l.f <= y && y < l.t
    })
  }
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16)
    return (
      'rgb(' +
      Math.round((n >> 16) * k) +
      ',' +
      Math.round(((n >> 8) & 255) * k) +
      ',' +
      Math.round((n & 255) * k) +
      ')'
    )
  }
  function paint(m, tex, list) {
    var c = m.oc,
      x = c.getContext('2d'),
      w = c.width,
      h = c.height,
      sx = w / (m.east - m.west),
      sy = h / (m.north - m.south)
    x.clearRect(0, 0, w, h)
    x.lineJoin = 'round'
    x.lineWidth = m === WIDE ? 1.6 : 2
    var soft =
      m === WIDE
        ? 7
        : 10 /* no hard border: the colour thins out at the edge, and a faint dotted line marks about where it ran */
    list.forEach(function (l) {
      if (!l.p || l.b[2] < m.west || l.b[0] > m.east || l.b[3] < m.south || l.b[1] > m.north) return
      x.beginPath()
      for (var i = 0; i < l.p.length; i += 2) {
        var px = (l.p[i] - m.west) * sx,
          py = (m.north - l.p[i + 1]) * sy
        if (i) x.lineTo(px, py)
        else x.moveTo(px, py)
      }
      x.closePath()
      x.shadowColor = l.c
      x.shadowBlur = soft
      x.fillStyle = l.c
      x.fill()
      x.shadowBlur = 0
      x.shadowColor = 'transparent'
      x.globalAlpha = 0.4
      x.setLineDash([1, 6])
      x.lineCap = 'round'
      x.strokeStyle = shade(l.c, 0.45)
      x.stroke()
      x.setLineDash([])
      x.globalAlpha = 1
    })
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  }
  // An incoming chapter or verse range selects the chapter's era, falling back to the book's date.
  var askRef = (params.get('ref') || params.get('book') || '').split(':')[0]
  function askedDay() {
    if (!askRef || !ERAS || !WHEN) return
    var m = /^\s*(.*?)\s*(?:\s(\d+))?\s*$/.exec(askRef),
      ch = m[2] ? +m[2] : 0,
      y = null,
      name = null
    askRef = ''
    var k = m[1]
      .toLowerCase()
      .replace(/^psalms$/, 'psalm')
      .replace(/^song of (songs|solomon)$/, 'song')
    WHEN.books.forEach(function (b) {
      if (b[0].toLowerCase() === k) {
        y = b[1]
        name = b[0]
      }
    })
    if (y == null) return
    ;((WHEN.chapters || {})[name] || []).forEach(function (c) {
      if (ch >= c[0]) y = c[1]
    })
    era.tween = null
    setMode('era')
    passageYear = y
    setYear(y)
  }
  function erasBegin(d) {
    var box = $('lands')
    ELANDS = d.lands
    ELANDS.forEach(function (l, i) {
      l.i = i
      if (l.p) {
        var b = [1e9, 1e9, -1e9, -1e9]
        for (var k = 0; k < l.p.length; k += 2) {
          b[0] = Math.min(b[0], l.p[k])
          b[2] = Math.max(b[2], l.p[k])
          b[1] = Math.min(b[1], l.p[k + 1])
          b[3] = Math.max(b[3], l.p[k + 1])
        }
        l.b = b
      }
      if (!l.a) return
      var short = l.n.split(',')[0]
      l.x = wx(l.a[0])
      l.z = wz(l.a[1])
      l.hk = Math.max(0, heightKm(l.a[0], l.a[1]))
      l.vis = false
      l.el = el('div', 'ln' + (l.k ? ' big' : ''), short)
      box.appendChild(l.el)
    })
    ;(d.groups || []).forEach(function (g) {
      g.x = wx(g.a[0])
      g.z = wz(g.a[1])
      g.s = 0
      g.el = el('div', 'ln big', g.n)
      g.el.style.transition = 'none'
      g.el.style.zIndex = 4
      g.el.style.pointerEvents = 'none'
      marks.appendChild(g.el)
      /* above the dots, so the one name reads */ GROUPS[g.id] = g
    })
    ELANDS.forEach(function (l) {
      if (l.g && l.el) l.el.style.transition = 'none'
    })
    ERAS = d
    measureLabels()
    barBegin()
    setupComparison()
    setYear(era.year)
    askedDay()
    if (journey) showJourneyYear(journey)
    if (open === 'eras' || open === 'books') tab(open)
  }
  /* each frame: the colour comes and goes softly, and one set of lands gives way to the next */
  function eraStep(now) {
    if (!ERAS) return
    if (era.tween) {
      var k = Math.min(1, (now - era.tween.t0) / era.tween.ms),
        e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
      setYear(era.tween.from + (era.tween.to - era.tween.from) * e)
      if (k >= 1) {
        era.tween = null
        flyEra()
      }
    }
    for (var id in GROUPS) {
      var g = GROUPS[id],
        live = era.on && g.f <= era.year && era.year < g.t,
        to = live && Hh / (2 * cam.s) > 215 ? 1 : 0
      g.live = live
      if (g.s !== to) {
        g.s += (to - g.s) * 0.09
        if (Math.abs(to - g.s) < 0.01) g.s = to
        dirty = true
      }
    }
    var want = era.on ? 1 : 0
    if (era.alpha !== want) {
      era.alpha += (want - era.alpha) * 0.1
      if (Math.abs(want - era.alpha) < 0.01) {
        era.alpha = want
        dirty = true
      }
    }
    if (era.fade) {
      var f = (now - era.fade) / 520
      if (f >= 1) {
        era.front ^= 1
        era.fade = 0
        dirty = true
        era.mix = era.front
      } else era.mix = era.front ? 1 - f : f
    } else if (era.on && era.key !== era.shown) {
      var list = living(),
        back = era.front ^ 1
      paint(WIDE, WIDE.ov[back], list)
      paint(HOLY, HOLY.ov[back], list)
      era.shown = era.key
      era.fade = now
    }
  }
  function setYear(y) {
    era.year = Math.min(99.9, Math.max(ERAS.periods[0].f, y))
    era.key = living()
      .map(function (l) {
        return l.i
      })
      .join(',')
    dirty = true
    syncEra()
  }
  function goYear(y) {
    era.tween = { from: era.year, to: y, t0: performance.now(), ms: 1000 }
  }
  function flyEra() {
    if (!ERAS || !era.on || show.mode === 'book') return
    var p = ERAS.periods[periodAt(era.year)]
    if (p.id === era.flown) return
    era.flown = p.id
    var f = p.frame.slice(),
      mx = (f[0] + f[2]) / 2,
      my = (f[1] + f[3]) / 2,
      k = 0.6
    f = [
      mx + (f[0] - mx) * k,
      my + (f[1] - my) * k,
      mx + (f[2] - mx) * k,
      my + (f[3] - my) * k,
    ] /* fit() leaves room for names; a frame needs less */
    fit(
      [
        { x: wx(f[0]), z: wz(f[1]) },
        { x: wx(f[2]), z: wz(f[1]) },
        { x: wx(f[0]), z: wz(f[3]) },
        { x: wx(f[2]), z: wz(f[3]) },
      ],
      1900
    )
  }
  /* the names of the lands: shown where the land is wide enough on the screen to hold its name */
  function landNames(ex, areas, occupied) {
    if (!ERAS) return
    const regionBoxes = new Set(areas.map(([box]) => box))
    const boxes = occupied.filter((box) => !regionBoxes.has(box))
    const reserved = boxes.length
    var per = Hh / (2 * cam.s),
      y = era.year
    /* where the name of a land of the year lies, the small name of a region gives way: Galatia the province and Galatia the
       region, one over the other, read as GALAGALATIA (Paul's Atlas film, 2026-12-18) */
    function give(b) {
      ;(areas || []).forEach(function (a) {
        var q = a[0]
        if (b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]) {
          a[1].el.classList.remove('lab')
          a[1].el.classList.add('small', 'hid')
        }
      })
    }
    /* a people seen from far off carries one name; closer in, the name parts into the names of its tribes */
    for (var id in GROUPS) {
      var g = GROUPS[id],
        gs = toScreen(g.x, (Math.max(0, heightKm(g.a[0], g.a[1])) * ex) / KM, g.z),
        e = g.s * g.s * (3 - 2 * g.s)
      g.sx = gs[0]
      g.sy = gs[1]
      g.e = e
      const bounds = [
        gs[0] - g.tw / 2 - 6,
        gs[1] - majorHeight,
        gs[0] + g.tw / 2 + 6,
        gs[1] + majorHeight,
      ]
      var gv =
        g.live &&
        e < 0.98 &&
        bounds[0] >= 0 &&
        bounds[2] <= W &&
        !boxes.some(
          ([l, t, r, b]) => bounds[0] < r && bounds[2] > l && bounds[1] < b && bounds[3] > t
        )
      g.el.style.opacity = gv ? (0.92 * (1 - e)).toFixed(3) : 0
      if (gv) {
        g.el.style.transform =
          'translate(' + gs[0].toFixed(1) + 'px,' + gs[1].toFixed(1) + 'px) translate(-50%,-50%)'
        if (e < 0.5) {
          boxes.push(bounds)
          give(boxes[boxes.length - 1])
        }
      }
    }
    ELANDS.forEach(function (l) {
      if (!l.el) return
      var show = false
      if (l.g) {
        var G = GROUPS[l.g],
          on = era.on && l.f <= y && y < l.t && G.e > 0.02,
          op = 0
        if (on) {
          var s0 = toScreen(l.x, (l.hk * ex) / KM, l.z),
            rp0 = l.r * per,
            px = G.sx + (s0[0] - G.sx) * G.e,
            py = G.sy + (s0[1] - G.sy) * G.e
          var b0 = [
              s0[0] - l.tw / 2 - 4,
              s0[1] - labelHeight,
              s0[0] + l.tw / 2 + 4,
              s0[1] + labelHeight,
            ],
            clash = false
          for (var j = 0; j < boxes.length; j++) {
            var o = boxes[j]
            if (b0[0] < o[2] && b0[2] > o[0] && b0[1] < o[3] && b0[3] > o[1]) {
              clash = true
              break
            }
          }
          if (!clash && rp0 * 6 > l.tw && b0[0] > 0 && b0[2] < W && s0[1] > 20 && s0[1] < Hh - 20) {
            boxes.push(b0)
            op = 0.92 * G.e
            if (G.e > 0.5) give(b0)
            l.el.style.transform =
              'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) translate(-50%,-50%)'
          }
        }
        l.el.style.opacity = op.toFixed(3)
        return
      }
      if (era.on && l.f <= y && y < l.t) {
        var s = toScreen(l.x, (l.hk * ex) / KM, l.z),
          rp = l.r * per
        if (
          s[0] > l.tw / 2 &&
          s[0] < W - l.tw / 2 &&
          s[1] > 20 &&
          s[1] < Hh - 20 &&
          rp > 9 &&
          rp * 4.6 > l.tw
        ) {
          var bx = [
              s[0] - l.tw / 2 - 6,
              s[1] - majorHeight,
              s[0] + l.tw / 2 + 6,
              s[1] + majorHeight,
            ],
            hit = false
          for (var i = 0; i < boxes.length; i++) {
            var q = boxes[i]
            if (bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1]) {
              hit = true
              break
            }
          }
          if (!hit) {
            boxes.push(bx)
            show = true
            give(bx)
            l.el.style.transform =
              'translate(' + s[0].toFixed(1) + 'px,' + s[1].toFixed(1) + 'px) translate(-50%,-50%)'
          }
        }
      }
      if (l.vis !== show) {
        l.vis = show
        l.el.classList.toggle('on', show)
      }
    })
    occupied.push(...boxes.slice(reserved))
  }
  /* the line of time on the map, and the Eras page in the sheet: both follow the year and the way places are shown */
  var bar = null
  function setMode(m) {
    if (m === 'era') {
      show.book = null
      era.on = true
      era.asked = true
    } else if (m === 'all') {
      show.book = null
      era.on = false
    }
    show.mode = m
    dirty = true
    syncEra()
  }
  function barBegin() {
    var P = ERAS.periods,
      time = $('spanT'),
      drag = false,
      kt
    time.setAttribute('aria-valuemin', P[0].f)
    time.setAttribute('aria-valuemax', 100)
    time.appendChild(el('div', 'time__track'))
    var seg = el('div', 'time__seg')
    time.appendChild(seg)
    for (var i = 1; i < P.length; i++) {
      var tk = el('div', 'time__tick')
      tk.style.left = (i / P.length) * 100 + '%'
      time.appendChild(tk)
    }
    var thumb = el('div', 'time__thumb')
    time.appendChild(thumb)
    bar = { pi: -1, seg: seg, thumb: thumb, time: time }
    /* taking hold of the line shows the places and borders of the year */
    function hold() {
      leavePassage()
      $('comparison').hidden = true
      if (show.mode !== 'era') {
        var was = show.mode
        setMode('era')
        if (was === 'book' && open === 'books') booksPage('bak')
      }
    }
    function at(e) {
      var r = time.getBoundingClientRect()
      era.tween = null
      setYear(yearOf((e.clientX - r.left) / r.width))
    }
    time.addEventListener('pointerdown', function (e) {
      e.preventDefault()
      var sel = window.getSelection && getSelection()
      if (sel && sel.rangeCount) sel.removeAllRanges()
      time.focus({ preventScroll: true })
      time.setPointerCapture(e.pointerId)
      drag = true
      hold()
      at(e)
    })
    time.addEventListener('dragstart', function (e) {
      e.preventDefault()
    })
    time.addEventListener('pointermove', function (e) {
      if (drag) at(e)
    })
    function end() {
      if (!drag) return
      drag = false
      era.flown = null
      flyEra()
    }
    time.addEventListener('pointerup', end)
    time.addEventListener('pointercancel', end)
    time.addEventListener('keydown', function (e) {
      var d =
        e.key === 'ArrowRight' || e.key === 'ArrowUp'
          ? 1
          : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
            ? -1
            : 0
      if (!d) return
      e.preventDefault()
      hold()
      era.tween = null
      setYear(yearOf(fracOf(era.year) + d / (P.length * 8)))
      clearTimeout(kt)
      kt = setTimeout(flyEra, 700)
    })
    $('spanAll').addEventListener('click', function () {
      leavePassage()
      $('comparison').hidden = true
      var wasBook = show.mode === 'book' && show.book
      if (show.mode === 'all') {
        setMode('era')
        era.flown = null
        flyEra()
      } else setMode('all')
      if (wasBook && open === 'books') booksPage('bak')
    })
    $('span').hidden = false
  }
  function syncEra() {
    if (!ERAS) return
    var P = ERAS.periods,
      pi = periodAt(era.year),
      p = P[pi],
      all = show.mode === 'all'
    if (bar) {
      bar.thumb.style.left = (fracOf(era.year) * 100).toFixed(3) + '%'
      $('spanY').textContent = yearText(era.year)
      bar.time.setAttribute('aria-valuenow', Math.round(era.year))
      bar.time.setAttribute('aria-valuetext', yearText(era.year) + ', ' + p.name)
      if (bar.pi !== pi) {
        bar.pi = pi
        $('spanP').textContent = p.name
        bar.seg.style.left = (pi / P.length) * 100 + '%'
        bar.seg.style.width = 100 / P.length + '%'
      }
      if (bar.all !== all) {
        bar.all = all
        $('span').classList.toggle('rest', all)
        $('spanAll').setAttribute('aria-pressed', all)
      }
    }
    var u = eraUI
    if (!u || !u.list.isConnected) return
    if (u.all !== all) {
      u.all = all
      u.none.hidden = !all
      u.block.hidden = all
      u.hide.textContent = era.on ? 'Hide the borders' : 'Show the borders'
      u.pi = -1
    }
    if (u.pi !== pi) {
      u.pi = pi
      u.h.textContent = p.name
      u.note.textContent = p.note
      u.meta.innerHTML = ''
      ;[
        ['Years', formatDates(p.dates)],
        ['In Scripture', p.ref],
      ].forEach(function (c) {
        var d = el('div')
        d.appendChild(el('small', '', c[0]))
        d.appendChild(el('b', '', c[1]))
        u.meta.appendChild(d)
      })
      u.rows.forEach(function (r, i) {
        r.classList.toggle('on', !all && i === pi)
      })
    }
    if (u.key !== era.key) {
      u.key = era.key
      u.legend.innerHTML = ''
      var seen = {}
      living().forEach(function (l) {
        if (!l.c || seen[l.n + l.c]) return
        seen[l.n + l.c] = 1
        var b = el('button', 'lrow post')
        b.type = 'button'
        var sw = el('u', 'sw')
        sw.style.background = l.c
        b.appendChild(sw)
        b.appendChild(el('span', '', l.n))
        b.appendChild(el('em', '', '→'))
        b.addEventListener('click', function () {
          var pts = []
          ELANDS.forEach(function (o) {
            if (o.n === l.n && o.c === l.c && o.p && o.f <= era.year && era.year < o.t)
              for (var k = 0; k < o.p.length; k += 2) pts.push({ x: wx(o.p[k]), z: wz(o.p[k + 1]) })
          })
          fit(pts, 1600)
        })
        u.legend.appendChild(b)
      })
    }
  }
  function chooseBook(name, year) {
    endJourney()
    show.mode = 'book'
    show.book = name
    era.on = true
    dirty = true
    if (ERAS) goYear(year)
    var at = PLACES.filter(function (p) {
      return seen(p) && (p.category === 'City' || p.category === 'Mountain')
    })
    if (at.length) fit(at, 1900)
    syncEra()
    booksPage()
    $('sheetBody').scrollTop = 0
  }
  /* one book: the places it names and the borders of its day */
  function bookPage(dir) {
    var nodes = [],
      B = WHEN ? WHEN.books : []
    var yr = 0
    B.forEach(function (b) {
      if (b[0] === show.book) yr = b[1]
    })
    var per = ERAS ? ERAS.periods[periodAt(yr)] : null,
      named = PLACES.filter(seen).sort(function (a, c) {
        return a.name < c.name ? -1 : 1
      })
    /* the way back to the list of books, at the top where it is seen */
    var bk = el('button', 'back', 'Books')
    bk.type = 'button'
    bk.addEventListener('click', function () {
      setMode('all')
      booksPage('bak')
    })
    nodes.push(bk)
    nodes.push(el('h3', '', show.book))
    var meta = el('div', 'meta')
    ;[
      ['Places named', String(named.length)],
      ['Borders', per ? per.name : ''],
    ].forEach(function (c) {
      var d = el('div')
      d.appendChild(el('small', '', c[0]))
      d.appendChild(el('b', '', c[1]))
      meta.appendChild(d)
    })
    nodes.push(meta)
    var hide = el('button', 'act soft', era.on ? 'Hide the borders' : 'Show the borders')
    hide.type = 'button'
    hide.style.margin = '0 0 6px'
    hide.addEventListener('click', function () {
      era.on = !era.on
      hide.textContent = era.on ? 'Hide the borders' : 'Show the borders'
      dirty = true
    })
    nodes.push(hide)
    nodes.push(el('h4', '', 'Places'))
    named.forEach(function (p) {
      nodes.push(placeRow(p))
    })
    page(nodes, dir)
  }
  /* the Eras page: the period of the year, the lands shown, and every period (books have their own page, Paul 2026-12-08) */
  function erasPage(dir) {
    var nodes = [],
      u = null
    if (!ERAS) nodes.push(el('p', 'none', 'The periods are being read.'))
    else {
      var P = ERAS.periods
      u = { pi: -1, key: null, all: null, rows: [] }
      u.none = el(
        'p',
        'd',
        'All ' + formatNumber(PLACES.length) + ' places are shown. The borders are off.'
      )
      u.block = el('div')
      u.h = el('h3')
      u.note = el('p', 'd')
      u.meta = el('div', 'meta')
      u.legend = el('div')
      var hide = (u.hide = el(
        'button',
        'act soft',
        era.on ? 'Hide the borders' : 'Show the borders'
      ))
      hide.type = 'button'
      hide.style.margin = '0 0 6px'
      hide.addEventListener('click', function () {
        era.on = !era.on
        hide.textContent = era.on ? 'Hide the borders' : 'Show the borders'
        dirty = true
      })
      ;[u.h, u.note, u.meta, hide, el('h4', '', 'Lands shown'), u.legend].forEach(function (n) {
        u.block.appendChild(n)
      })
      var list = (u.list = el('div'))
      P.forEach(function (p) {
        var b = el('button', 'lrow')
        b.type = 'button'
        var s = el('span', '', p.name)
        s.appendChild(el('small', '', formatDates(p.dates)))
        b.appendChild(s)
        b.appendChild(el('em', '', '→'))
        b.addEventListener('click', function () {
          if (show.mode !== 'era' || !era.on) setMode('era')
          hide.textContent = 'Hide the borders'
          era.flown = null
          goYear(p.show)
        })
        u.rows.push(b)
        list.appendChild(b)
      })
      nodes.push(u.none, u.block, el('h4', '', 'Every period'), list)
    }
    eraUI = u
    page(nodes, dir)
    syncEra()
  }
  /* the Books page: every book, each opening the places it names and the borders of its day */
  function booksPage(dir) {
    if (show.mode === 'book' && show.book) {
      bookPage(dir)
      return
    }
    var nodes = []
    if (!WHEN) nodes.push(el('p', 'none', 'The books are being read.'))
    else {
      nodes.push(
        el('p', 'd', 'Choose a book to see the places it names, with the borders of its day.')
      )
      WHEN.books.forEach(function (b) {
        var n = PLACES.filter(function (p) {
          return (p.scripture_books || []).indexOf(b[0]) >= 0
        }).length
        if (!n) return
        var r = el('button', 'lrow')
        r.type = 'button'
        var s = el('span', '', b[0])
        s.appendChild(el('small', '', n + (n === 1 ? ' place' : ' places')))
        r.appendChild(s)
        r.appendChild(el('em', '', '→'))
        r.addEventListener('click', function () {
          chooseBook(b[0], b[1])
        })
        nodes.push(r)
      })
    }
    page(nodes, dir)
  }
  function addStop(p) {
    if (route.indexOf(p) >= 0 || route.length >= 20) return
    if (chosen) {
      chosen.el.classList.remove('on')
      chosen = null
    }
    route.push(p)
    setOpen('measure')
    tab('measure')
    if (route.length > 1) {
      fit(route, 1400)
      line.p = route.length - 2
      lineTo(route.length - 1, 900)
    } else fit([p], 1400)
    dirty = true
  }
  function setOpen(name) {
    if (name) {
      leavePassage()
      $('comparison').hidden = true
    }
    if (name !== 'journeys' && journey) endJourney()
    open = name
    doors.forEach(function (d) {
      d.setAttribute('aria-expanded', d.dataset.tab === name)
    })
    document.body.classList.toggle('sheet-open', !!name)
    if (!name) $('sheet').classList.remove('tall')
    if (name) $('sheetName').textContent = NAMES[name]
    slide()
    dirty = true
  }
  doors.forEach(function (d) {
    d.addEventListener('click', function () {
      var t = d.dataset.tab
      if (open === t) {
        setOpen(null)
        return
      }
      if (chosen) {
        chosen.el.classList.remove('on')
        chosen = null
        dirty = true
      }
      setOpen(t)
      if (t === 'eras' && (!era.asked || show.mode === 'book')) {
        setMode('era')
        era.flown = null
        setTimeout(flyEra, 60)
      }
      tab(t)
    })
  })
  $('sheetClose').addEventListener('click', function () {
    if (chosen) {
      chosen.el.classList.remove('on')
      chosen = null
    }
    endJourney()
    setOpen(null)
  })
  /* the places put away and brought back: the box by the scale, or H (Paul, 2026-12-19) */
  function setDots(on) {
    dotsOn = on
    $('dots').checked = on
    dirty = true
  }
  $('dots').addEventListener('change', function () {
    leavePassage()
    setDots(this.checked)
  })
  /* the roads shown and put away: their box under Places, or R (Paul, 2026-12-19) */
  function setRoads(on) {
    roadsOn = on
    $('roads').checked = on
    if (on)
      roadsLoad().then(function () {
        dirty = true
      })
    dirty = true
  }
  $('roads').addEventListener('change', function () {
    setRoads(this.checked)
  })
  addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase()
    if (e.metaKey || e.ctrlKey || e.altKey || (k !== 'h' && k !== 'r')) return
    var t = e.target
    if (
      t &&
      (t.isContentEditable ||
        /^(TEXTAREA|SELECT)$/.test(t.tagName) ||
        (t.tagName === 'INPUT' && t.type !== 'checkbox'))
    )
      return
    e.preventDefault()
    if (k === 'h') {
      leavePassage()
      setDots(!dotsOn)
    } else setRoads(!roadsOn)
  })
  addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && open) $('sheetClose').click()
  })
  addEventListener('resize', slide)

  /* ---------- begin ---------- */
  size()

  /* the land shows as soon as its base is read; the places join it when their list arrives */
  var landed = Promise.all([first(LAND.wide), first(LAND.holy)]).then(function (got) {
    WIDE = got[0]
    HOLY = got[1]
    geoW = sheet(640, 340)
    geoH = sheet(440, 560)
    ;[
      [WIDE, 2048, 1088],
      [HOLY, 1024, 1304],
    ].forEach(function (a) {
      var c = document.createElement('canvas')
      c.width = a[1]
      c.height = a[2]
      a[0].oc = c
      a[0].ov = [ovTex(), ovTex()]
    })
    $('low').hidden = false
    $('turn').hidden = false
    Object.assign(cam, VIEWS.holy)
    document.body.classList.add('ready')
    resetScenery()
    requestAnimationFrame(frame)
    sharpen()
  })
  // Show the preview first, then refine the terrain and all marker elevations.
  let detail
  function sharpen() {
    if (detail) return detail
    detail = sharp(HOLY)
      .then(stand)
      .then(function () {
        return sharp(WIDE)
      })
      .then(stand)
      .catch(function () {})
    return detail
  }
  function stand() {
    PLACES.forEach(function (p) {
      p.hk = Math.max(0, heightKm(p.lng, p.lat))
    })
    RIVERS.forEach(function (r) {
      for (var i = 0; i < r.pts.length; i++) r.hk[i] = heightKm(r.pts[i][0], r.pts[i][1])
    })
    ELANDS.forEach(function (l) {
      if (l.a) l.hk = Math.max(0, heightKm(l.a[0], l.a[1]))
    })
    if (ROADS)
      ROADS.forEach(function (r) {
        for (var i = 0; i < r.hk.length; i++) r.hk[i] = heightKm(r.p[i * 2], r.p[i * 2 + 1])
      })
    dirty = true
  }
  landed
    .then(function () {
      return load('rivers')
    })
    .then(function (list) {
      RIVERS = list.map(function (r) {
        var w = new Float32Array(r.pts.length * 2)
        r.pts.forEach(function (p, i) {
          w[i * 2] = wx(p[0])
          w[i * 2 + 1] = wz(p[1])
        })
        r.w = w
        r.hk = new Float32Array(r.pts.length)
        return r
      })
      stand()
    })
    .catch(function () {})
  landed
    .then(function () {
      return load('when')
    })
    .then(function (d) {
      WHEN = d
      dirty = true
      askedDay()
      if (open === 'books') tab('books')
    })
    .catch(function (e) {
      console.error(e)
    })
  /* ---------- paper: a map drawn for the page, north up, in black line so it prints on any printer.
     It shows what the screen shows (the same middle, the same reach, the same places and borders), drawn flat.
     Every place has its name; where names would lie on one another the place takes a number and the name goes in a key. ---------- */
  var MASKS = null,
    INK = 'bw' /* INK: 'bw' (black line, any printer) or 'color' (the screen's colours) */
  var ROADASH = [[], [2.6, 1.8], [0.5, 1.4]] /* the roads on paper: known, conjectured, a guess */
  function masks() {
    return (
      MASKS ||
      (MASKS = Promise.all([img(LAND.wide.mask), img(LAND.holy.mask)]).then(function (m) {
        MASKS.got = m
        return m
      }))
    )
  }
  /* land one pixel wide, such as the bar of Lake Bardawil, which the printed shore would wash out (the blur below, or where
     a browser skips that blur, two pixels that meet only at a corner): found once for each mask, with room to spare, and
     drawn again unblurred, with the land touching it so it stays joined to the shore, so the print keeps it as the screen
     does (Paul, 2026-12-19). The blur is worked out here by hand: some browsers skip a canvas filter on a canvas read back. */
  function thinLand(im) {
    if (im.thinDone) return im.thin
    var w = im.width,
      h = im.height,
      cv1 = document.createElement('canvas')
    cv1.width = w
    cv1.height = h
    var x = cv1.getContext('2d', { willReadFrequently: true })
    x.drawImage(im, 0, 0)
    var s = x.getImageData(0, 0, w, h).data,
      N = w * h,
      a = new Float32Array(N),
      c = new Float32Array(N),
      t = new Uint8Array(N),
      K = [0.0152, 0.2188, 0.532, 0.2188, 0.0152]
    var o = x.createImageData(w, h),
      od = o.data,
      n = 0,
      i,
      k,
      X,
      Y,
      j,
      v,
      dx,
      dy,
      keep
    for (i = 0; i < N; i++) a[i] = s[i * 4]
    for (Y = 0; Y < h; Y++)
      for (X = 0; X < w; X++) {
        for (v = 0, j = -2; j <= 2; j++)
          v += K[j + 2] * a[Y * w + Math.min(w - 1, Math.max(0, X + j))]
        c[Y * w + X] = v
      }
    for (Y = 0; Y < h; Y++)
      for (X = 0; X < w; X++) {
        for (v = 0, j = -2; j <= 2; j++)
          v += K[j + 2] * c[Math.min(h - 1, Math.max(0, Y + j)) * w + X]
        i = Y * w + X
        t[i] = a[i] < 64 && v > 60 ? 1 : 0
      }
    for (Y = 0; Y < h; Y++)
      for (X = 0; X < w; X++) {
        i = Y * w + X
        k = i * 4
        keep = 0
        if (a[i] < 64)
          for (dy = -1; dy <= 1 && !keep; dy++)
            for (dx = -1; dx <= 1 && !keep; dx++)
              if (X + dx >= 0 && Y + dy >= 0 && X + dx < w && Y + dy < h && t[i + dy * w + dx])
                keep = 1
        od[k] = od[k + 1] = od[k + 2] = keep ? 0 : 255
        od[k + 3] = 255
        n += keep
      }
    x.putImageData(o, 0, 0)
    im.thinDone = true
    im.thin = n ? cv1 : null
    return im.thin
  }
  function paperDraw() {
    var PW = 979,
      PH = 706,
      HEAD = 46,
      S = 3,
      box = $('paper'),
      COL = INK === 'color',
      per = ERAS ? ERAS.periods[periodAt(era.year)] : null
    /* the ground in view: the middle of the uncovered map, and as far out as the screen reaches */
    var side = open && !narrow.matches ? $('sheet').offsetWidth : 0,
      low = open && narrow.matches ? $('sheet').offsetHeight : 0,
      uw = W - side,
      uh = Hh - low
    var mid = ground(uw / 2, uh / 2),
      reachX = cam.s * (uw / Hh),
      reachZ = ((cam.s * (uh / Hh)) / Math.sin(cam.pitch)) * 0.8
    var meas = document.createElement('canvas').getContext('2d')
    function tw(t, font, ls) {
      meas.font = font
      return meas.measureText(t).width + (ls || 0) * t.length
    }
    var F = {
      city: '10.5px "Instrument Serif",serif',
      star: '14px "Instrument Serif",serif',
      area: '6.6px "DM Mono",monospace',
      land: '8.2px "Instrument Serif",serif',
      num: '8.6px "DM Mono",monospace',
    }
    /* a journey on the map is what the page is of: it frames the journey's stops, whatever book or era is chosen */
    var trail = journey
      ? journey.ids
          .map(function (id) {
            return byId[id]
          })
          .filter(Boolean)
      : null
    function shown(p) {
      if (focusPlaces) return focusPlaces.includes(p)
      return p === chosen || seen(p) || (trail && trail.indexOf(p) >= 0)
    }
    function plan(mw, fr) {
      var mh = PH - HEAD,
        A = mw / mh,
        hZ = Math.max(reachZ, reachX / A),
        hX = hZ * A,
        mx = mid[0],
        mz = mid[1]
      /* the page closes in on the places in view, so that they fill it */
      /* a chosen book prints whole, wherever the screen has gone since (a place opened flies the screen in close) */
      var x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9,
        got = 0,
        whole = !!focusPlaces || (show.mode === 'book' && !!show.book)
      PLACES.forEach(function (p) {
        if (
          trail
            ? trail.indexOf(p) < 0
            : p.category === 'Region' ||
              p.category === 'Geographic' ||
              !shown(p) ||
              (!whole && (Math.abs(p.x - mx) > hX || Math.abs(p.z - mz) > hZ))
        )
          return
        got++
        x0 = Math.min(x0, p.x)
        x1 = Math.max(x1, p.x)
        z0 = Math.min(z0, p.z)
        z1 = Math.max(z1, p.z)
      })
      if (fr) {
        hZ = Math.max(fr.hZ, fr.hX / A)
        hX = hZ * A
        mx = fr.x
        mz = fr.z
      } else if (got > 1) {
        var tx = Math.max(0.12, ((x1 - x0) / 2) * 1.3 + 0.1),
          tz = Math.max(0.12, ((z1 - z0) / 2) * 1.16 + 0.06),
          nz = Math.max(tz, tx / A)
        if (whole || trail || nz < hZ) {
          hZ = nz
          hX = hZ * A
          mx = (x0 + x1) / 2
          mz = (z0 + z1) / 2
        }
      }
      function px(x) {
        return (((x - mx) / hX) * mw) / 2 + mw / 2
      }
      function py(z) {
        return (((z - mz) / hZ) * mh) / 2 + mh / 2
      }
      var boxes = [],
        out = {
          mw: mw,
          mh: mh,
          hX: hX,
          hZ: hZ,
          px: px,
          py: py,
          mx: mx,
          mz: mz,
          lands: [],
          names: [],
          areas: [],
          dots: [],
          key: [],
          keyed: [],
        }
      function free(b) {
        if (b[0] < 2 || b[1] < 2 || b[2] > mw - 2 || b[3] > mh - 2) return false
        for (var i = 0; i < boxes.length; i++) {
          var q = boxes[i]
          if (b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]) return false
        }
        return true
      }
      var list = PLACES.filter(function (p) {
        if (!shown(p)) return false
        p.qx = px(p.x)
        p.qy = py(p.z)
        return p.qx > 3 && p.qx < mw - 3 && p.qy > 3 && p.qy < mh - 3
      })
      var pts = list
        .filter(function (p) {
          return p.category !== 'Region' && p.category !== 'Geographic'
        })
        .sort(function (a, b) {
          return (
            (trail ? (trail.indexOf(b) >= 0 ? 1 : 0) - (trail.indexOf(a) >= 0 ? 1 : 0) : 0) ||
            (b.star ? 1 : 0) - (a.star ? 1 : 0) ||
            a.rank - b.rank
          )
        })
      pts.forEach(function (p) {
        var r = p.star ? 3.2 : 2.3
        boxes.push([p.qx - r, p.qy - r, p.qx + r, p.qy + r])
        p._d = { qx: p.qx, qy: p.qy, star: p.star, category: p.category, name: p.name }
        out.dots.push(p._d)
      })
      /* the names of the lands of the year lie where the colour lies on the screen */
      if (era.on && ERAS) {
        var had = {}
        living().forEach(function (l) {
          if (!l.a) return
          var n = l.n.split(',')[0].toUpperCase(),
            x = px(wx(l.a[0])),
            y = py(wz(l.a[1])),
            big = l.k ? 1.25 : 1,
            w = tw(n, F.land, 1.5) * big,
            b = [x - w / 2 - 2, y - 5 * big, x + w / 2 + 2, y + 5 * big]
          if (had[n + Math.round(x / 30) + Math.round(y / 30)] || !free(b)) return
          had[n + Math.round(x / 30) + Math.round(y / 30)] = 1
          boxes.push(b)
          out.lands.push({ t: n, x: x, y: y, big: big })
        })
      }
      /* each place tries eight seats round its dot, the most named places first */
      pts.forEach(function (p) {
        var f = p.star ? F.star : F.city,
          h = p.star ? 12 : 9.5,
          w = tw(p.name, f),
          g = p.star ? 5 : 4,
          x = p.qx,
          y = p.qy,
          put = null
        var seats = [
          [x + g, y - h / 2],
          [x - g - w, y - h / 2],
          [x + g - 1, y - h - 1],
          [x - g - w + 1, y - h - 1],
          [x + g - 1, y + 1],
          [x - g - w + 1, y + 1],
          [x - w / 2, y - h - g],
          [x - w / 2, y + g],
        ]
        for (var i = 0; i < seats.length && !put; i++) {
          var b = [seats[i][0] - 1, seats[i][1], seats[i][0] + w + 1, seats[i][1] + h]
          if (free(b)) {
            put = b
          }
        }
        if (put) {
          boxes.push(put)
          out.names.push({ t: p.name, x: put[0] + 1, y: put[1] + h * 0.78, f: f })
          return
        }
        /* on a journey's page a place off the journey with no room for its name is left out, not numbered */
        if (trail && trail.indexOf(p) < 0) {
          p._d.hide = 1
          return
        }
        var n = out.key.length + 1,
          nw = tw(String(n), F.num) + 1,
          ns = [
            [x + 3.5, y - 4.5],
            [x - 3.5 - nw, y - 4.5],
            [x + 2, y - 11],
            [x - 2 - nw, y - 11],
            [x + 2, y + 2],
            [x - 2 - nw, y + 2],
          ],
          at = ns[0]
        for (var j = 0; j < ns.length; j++) {
          var nb = [ns[j][0], ns[j][1], ns[j][0] + nw, ns[j][1] + 9]
          if (free(nb)) {
            at = ns[j]
            boxes.push(nb)
            break
          }
        }
        out.key.push(p.name)
        out.keyed.push({ x: p.x, z: p.z, qx: p.qx, qy: p.qy })
        out.names.push({ t: String(n), x: at[0], y: at[1] + 7.4, f: F.num })
      })
      list.forEach(function (p) {
        if (p.category !== 'Region' && p.category !== 'Geographic') return
        var t = p.name.toUpperCase(),
          w = tw(t, F.area, 1.2),
          b = [p.qx - w / 2 - 1, p.qy - 4.5, p.qx + w / 2 + 1, p.qy + 4.5]
        if (free(b)) {
          boxes.push(b)
          out.areas.push({ t: t, x: p.qx - w / 2, y: p.qy + 2.4 })
        }
      })
      return out
    }
    /* the key's column: one row of names in type of 15px down to 12px; past 46 names, two rows side by side */
    function laid(fr) {
      var P = plan(PW, fr),
        kn = P.key.length,
        two = kn > 36,
        kf = Math.max(
          8,
          Math.min(15, Math.floor((PH - HEAD) / Math.max(1, two ? Math.ceil(kn / 2) : kn) / 1.5))
        )
      if (kn) {
        var kw = 0
        P.key.forEach(function (n) {
          kw = Math.max(kw, tw(n, kf + 'px "Instrument Serif",serif'))
        })
        kw = Math.min(two ? 330 : 220, (kw + kf * 2.6) * (two ? 2 : 1) + (two ? 14 : 0) + 8)
        P = plan(PW - 16 - Math.ceil(kw), fr)
      }
      return { P: P, two: two, kf: kf }
    }
    var M = laid(null)
    /* where names crowd into numbers, the crowd gets a page of its own, drawn four times as large or more: the part
       of the page that holds the most numbered places. If that page is still crowded, the third page enlarges the
       thickest part of it in turn; if not, the third page is the next most crowded part of the first. */
    function dense(P, skip) {
      var K = P.keyed.filter(function (q) {
          return !skip || Math.abs(q.x - skip.mx) > skip.hX || Math.abs(q.z - skip.mz) > skip.hZ
        }),
        wX = P.hX / 4,
        wZ = P.hZ / 4,
        best = null,
        u = (2 * P.hX) / P.mw
      K.forEach(function (c) {
        var g = K.filter(function (q) {
          return Math.abs(q.x - c.x) <= wX && Math.abs(q.z - c.z) <= wZ
        })
        if (!best || g.length > best.length) best = g
      })
      if (!best) return null
      var x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9
      best.forEach(function (q) {
        x0 = Math.min(x0, q.x)
        x1 = Math.max(x1, q.x)
        z0 = Math.min(z0, q.z)
        z1 = Math.max(z1, q.z)
      })
      return laid({
        x: (x0 + x1) / 2,
        z: (z0 + z1) / 2,
        hX: Math.min(wX, Math.max((x1 - x0) / 2 + 36 * u, 80 * u)),
        hZ: Math.min(wZ, Math.max((z1 - z0) / 2 + 36 * u, 62 * u)),
      })
    }
    function mark(D, n) {
      return { x: D.P.mx, z: D.P.mz, hX: D.P.hX, hZ: D.P.hZ, t: 'Page ' + n }
    }
    var details = [],
      marks = [],
      marks2 = [],
      d1 = dense(M.P),
      d2 = null
    if (d1) {
      d1.from = 1
      details.push(d1)
      marks.push(mark(d1, 2))
      if (d1.P.key.length > 8) {
        d2 = dense(d1.P)
        if (d2) {
          d2.from = 2
          marks2.push(mark(d2, 3))
        }
      } else {
        d2 = dense(M.P, d1.P)
        if (d2) {
          d2.from = 1
          marks.push(mark(d2, 3))
        }
      }
      if (d2) details.push(d2)
    }
    /* in colour, the land as the screen shows it from straight above: the same heights, the same tints for height and
       the same light from the north-west, worked out here from the height maps; a touch lighter, for ink on paper */
    function relief(c, P, mw, mh) {
      if (!WIDE || !WIDE.hk) return
      var R = 2,
        w = Math.round(mw * R),
        h = Math.round(mh * R),
        rc = document.createElement('canvas')
      rc.width = w
      rc.height = h
      var x2 = rc.getContext('2d'),
        id = x2.createImageData(w, h),
        d = id.data,
        Lx = -0.62,
        Ly = 0.58,
        Lz = -0.52,
        Ll = Math.sqrt(Lx * Lx + Ly * Ly + Lz * Lz)
      Lx /= Ll
      Ly /= Ll
      Lz /= Ll
      function sm(a, b, v) {
        var t = Math.min(1, Math.max(0, (v - a) / (b - a)))
        return t * t * (3 - 2 * t)
      }
      function mix3(a, b, t) {
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
      }
      function at(m, fx, fy) {
        var W2 = m.tw,
          H2 = m.th
        fx = Math.min(W2 - 1, Math.max(0, fx))
        fy = Math.min(H2 - 1, Math.max(0, fy))
        var x0 = Math.floor(fx),
          y0 = Math.floor(fy),
          x1 = Math.min(W2 - 1, x0 + 1),
          y1 = Math.min(H2 - 1, y0 + 1),
          tx = fx - x0,
          ty = fy - y0,
          k = m.hk
        return (
          (k[y0 * W2 + x0] * (1 - tx) + k[y0 * W2 + x1] * tx) * (1 - ty) +
          (k[y1 * W2 + x0] * (1 - tx) + k[y1 * W2 + x1] * tx) * ty
        )
      }
      var maps = [HOLY, WIDE]
        .filter(function (m) {
          return m && m.hk
        })
        .map(function (m) {
          return {
            m: m,
            kx: ((m.east - m.west) / m.tw) * KM * COS,
            ky: ((m.north - m.south) / m.th) * KM,
            sh: m === WIDE ? 9 : 3.4,
          }
        })
      var A = [0.72, 0.72, 0.52],
        B = [0.83, 0.74, 0.54],
        C = [0.89, 0.82, 0.68],
        D = [0.97, 0.95, 0.91],
        E = [0.74, 0.61, 0.43]
      function tint(g, lon, lat) {
        var m = g.m,
          fx = ((lon - m.west) / (m.east - m.west)) * m.tw - 0.5,
          fy = ((m.north - lat) / (m.north - m.south)) * m.th - 0.5
        var hv = at(m, fx, fy),
          hx = at(m, fx + 1, fy) - at(m, fx - 1, fy),
          hy = at(m, fx, fy + 1) - at(m, fx, fy - 1)
        var nx = (-hx / (2 * g.kx)) * g.sh,
          nz = (-hy / (2 * g.ky)) * g.sh,
          nl = Math.sqrt(nx * nx + 1 + nz * nz),
          dd = Math.min(1, Math.max(0, ((nx * Lx + Ly + nz * Lz) / nl) * 1.25 - 0.12))
        var cc = mix3(A, B, sm(0, 0.55, hv))
        cc = mix3(cc, C, sm(0.6, 1.5, hv))
        cc = mix3(cc, D, sm(1.9, 3.1, hv))
        cc = mix3(cc, E, sm(0, -0.3, hv))
        return mix3(
          [cc[0] * 0.5, cc[1] * 0.45, cc[2] * 0.55],
          [cc[0] * 1.13, cc[1] * 1.09, cc[2] * 0.99],
          dd
        )
      }
      for (var py = 0; py < h; py++) {
        var lat = LAT0 - ((((py + 0.5) / R - mh / 2) / (mh / 2)) * P.hZ + P.mz)
        for (var qx = 0; qx < w; qx++) {
          var o = (py * w + qx) * 4,
            lon = ((((qx + 0.5) / R - mw / 2) / (mw / 2)) * P.hX + P.mx) / COS + LON0,
            cc = null
          /* the near map, and within half a degree of its edge, faded into the wide one so no seam shows */
          for (var j = 0; j < maps.length && !cc; j++) {
            var mm = maps[j].m
            if (!inside(mm, lon, lat)) continue
            cc = tint(maps[j], lon, lat)
            if (mm === HOLY && maps[j + 1] && inside(maps[j + 1].m, lon, lat)) {
              var e = Math.min(lon - mm.west, mm.east - lon, mm.north - lat, lat - mm.south) / 0.5
              if (e < 1) cc = mix3(tint(maps[j + 1], lon, lat), cc, sm(0, 1, e))
            }
          }
          if (!cc) continue
          d[o] = Math.min(255, (cc[0] * 0.9 + 0.1) * 255)
          d[o + 1] = Math.min(255, (cc[1] * 0.9 + 0.1) * 255)
          d[o + 2] = Math.min(255, (cc[2] * 0.9 + 0.1) * 255)
          d[o + 3] = 255
        }
      }
      x2.putImageData(id, 0, 0)
      c.imageSmoothingQuality = 'high'
      c.drawImage(rc, 0, 0, mw, mh)
    }
    function render(P, marks) {
      var mw = P.mw,
        mh = P.mh,
        cvs = document.createElement('canvas')
      cvs.width = Math.round(mw * S)
      cvs.height = Math.round(mh * S)
      var c = cvs.getContext('2d')
      c.scale(S, S)
      c.fillStyle = '#fff'
      c.fillRect(0, 0, mw, mh)
      c.lineJoin = 'round'
      c.lineCap = 'round'
      /* the borders of the year: broken lines, with no colour to lean on. A border two lands share is drawn once;
       drawn twice, the breaks of one fill the breaks of the other and the line reads as unbroken */
      var hasB = false
      /* in colour, each land of the year takes a light wash of its own colour and a solid edge in a deeper shade of it */
      if (COL) {
        c.fillStyle = '#fbf8f1'
        c.fillRect(0, 0, mw, mh)
        relief(c, P, mw, mh)
      }
      if (COL && era.on && ERAS) {
        var lv = living().filter(function (l) {
          return l.p && l.c
        })
        var ring = function (l) {
          c.beginPath()
          for (var k = 0; k < l.p.length; k += 2) {
            var x = P.px(wx(l.p[k])),
              y = P.py(wz(l.p[k + 1]))
            if (k) c.lineTo(x, y)
            else c.moveTo(x, y)
          }
          c.closePath()
        }
        lv.forEach(function (l) {
          hasB = true
          ring(l)
          c.globalAlpha = 0.3
          c.fillStyle = l.c
          c.fill()
          c.globalAlpha = 1
        })
        lv.forEach(function (l) {
          ring(l)
          c.strokeStyle = shade(l.c, 0.6)
          c.lineWidth = 0.8
          c.stroke()
        })
      } else if (era.on && ERAS) {
        c.strokeStyle = '#6a6a6a'
        c.lineWidth = 0.7
        c.setLineDash([3.2, 2.2])
        c.lineCap = 'butt'
        var drawn = {}
        living().forEach(function (l) {
          if (!l.p) return
          hasB = true
          var n = l.p.length / 2
          c.beginPath()
          for (var k = 0; k < n; k++) {
            var j = (k + 1) % n,
              a = l.p[k * 2].toFixed(3) + ',' + l.p[k * 2 + 1].toFixed(3),
              b = l.p[j * 2].toFixed(3) + ',' + l.p[j * 2 + 1].toFixed(3),
              key = a < b ? a + '|' + b : b + '|' + a
            if (drawn[key]) continue
            drawn[key] = 1
            var fwd = a < b,
              k0 = fwd ? k : j,
              k1 = fwd ? j : k
            c.moveTo(P.px(wx(l.p[k0 * 2])), P.py(wz(l.p[k0 * 2 + 1])))
            c.lineTo(P.px(wx(l.p[k1 * 2])), P.py(wz(l.p[k1 * 2 + 1])))
          }
          c.stroke()
        })
        c.setLineDash([])
        c.lineCap = 'round'
      }
      /* the water: a light grey with a firm shore, laid over the borders so that none runs out to sea */
      if (MASKS && MASKS.got) {
        var wc = document.createElement('canvas')
        wc.width = cvs.width
        wc.height = cvs.height
        var w2 = wc.getContext('2d', { willReadFrequently: true })
        w2.fillStyle = '#000'
        w2.fillRect(0, 0, wc.width, wc.height)
        w2.imageSmoothingQuality = 'high'
        var tc = document.createElement('canvas')
        tc.width = wc.width
        tc.height = wc.height
        var t2 = tc.getContext('2d', { willReadFrequently: true })
        t2.fillStyle = '#fff'
        t2.fillRect(0, 0, tc.width, tc.height)
        t2.imageSmoothingQuality = 'high'
        ;[
          [LAND.wide, MASKS.got[0]],
          [LAND.holy, MASKS.got[1]],
        ].forEach(function (a) {
          var m = a[0],
            x0 = P.px(wx(m.west)) * S,
            y0 = P.py(wz(m.north)) * S,
            x1 = P.px(wx(m.east)) * S,
            y1 = P.py(wz(m.south)) * S,
            per1 = (x1 - x0) / a[1].width
          w2.filter = per1 > 1.5 ? 'blur(' + (per1 * 0.75).toFixed(1) + 'px)' : 'none'
          w2.drawImage(a[1], x0, y0, x1 - x0, y1 - y0)
          var th = thinLand(a[1])
          if (th) t2.drawImage(th, x0, y0, x1 - x0, y1 - y0)
          else t2.fillRect(x0, y0, x1 - x0, y1 - y0)
        })
        w2.filter = 'none'
        var id = w2.getImageData(0, 0, wc.width, wc.height),
          d = id.data,
          td = t2.getImageData(0, 0, tc.width, tc.height).data,
          ww = wc.width,
          wh = wc.height,
          wet = new Uint8Array(ww * wh),
          i,
          x,
          y
        for (i = 0; i < ww * wh; i++)
          wet[i] =
            d[i * 4] > 105 && td[i * 4] > 160
              ? 1
              : 0 /* kept land a shade wide, so pixels that meet only at a corner stay joined */
        for (y = 0; y < wh; y++)
          for (x = 0; x < ww; x++) {
            i = y * ww + x
            var o = i * 4
            if (!wet[i]) {
              d[o + 3] = 0
              continue
            }
            var edge = false
            for (var r = 1; r <= 2 && !edge; r++)
              edge =
                (x >= r && !wet[i - r]) ||
                (x < ww - r && !wet[i + r]) ||
                (y >= r && !wet[i - r * ww]) ||
                (y < wh - r && !wet[i + r * ww])
            if (COL) {
              var sc = edge ? [79, 138, 156] : [158, 199, 205]
              d[o] = sc[0]
              d[o + 1] = sc[1]
              d[o + 2] = sc[2]
            } else {
              var v = edge ? 70 : 226
              d[o] = d[o + 1] = d[o + 2] = v
            }
            d[o + 3] = 255
          }
        w2.putImageData(id, 0, 0)
        c.drawImage(wc, 0, 0, mw, mh)
      }
      /* the roads, when the screen shows them: a fine line, broken where Itiner-e conjectures the course, dotted where the road
       itself is only possible; a page that has any carries the credit under its title */
      P.roads = [0, 0, 0]
      if (roadsHere()) {
        var rx0 = P.mx - P.hX,
          rx1 = P.mx + P.hX,
          rz0 = P.mz - P.hZ,
          rz1 = P.mz + P.hZ,
          rfar = P.hZ > 4.5
        ;[1, 0].forEach(function (m) {
          ;[0, 1, 2].forEach(function (cg) {
            var any = false
            c.beginPath()
            ROADS.forEach(function (r) {
              var b = r.b
              if (
                r.m !== m ||
                r.c !== cg ||
                (rfar && !m) ||
                b[1] < rx0 ||
                b[0] > rx1 ||
                b[3] < rz0 ||
                b[2] > rz1
              )
                return
              any = true
              for (var k = 0; k < r.w.length; k += 2) {
                var x = P.px(r.w[k]),
                  y = P.py(r.w[k + 1])
                if (k) c.lineTo(x, y)
                else c.moveTo(x, y)
              }
            })
            if (!any) return
            P.roads[cg] = 1
            c.strokeStyle = COL ? '#3d3a33' : '#000'
            c.lineWidth = m ? 0.75 : 0.45
            c.setLineDash(ROADASH[cg])
            c.lineCap = 'butt'
            c.stroke()
          })
        })
        c.setLineDash([])
        c.lineCap = 'round'
      }
      RIVERS.forEach(function (r) {
        c.beginPath()
        for (var k = 0; k < r.w.length; k += 2) {
          var x = P.px(r.w[k]),
            y = P.py(r.w[k + 1])
          if (k) c.lineTo(x, y)
          else c.moveTo(x, y)
        }
        c.strokeStyle = COL ? '#4f8fa6' : '#4a4a4a'
        c.lineWidth = r.big ? 1.1 : 0.6
        c.stroke()
      })
      if (journey) {
        var st = journey.ids
          .map(function (id) {
            return byId[id]
          })
          .filter(Boolean)
        c.beginPath()
        st.forEach(function (p, k) {
          var x = P.px(p.x),
            y = P.py(p.z)
          if (k) c.lineTo(x, y)
          else c.moveTo(x, y)
        })
        c.strokeStyle = COL ? '#9c3b1c' : '#000'
        c.lineWidth = 1.5
        c.setLineDash([5, 3])
        c.stroke()
        c.setLineDash([])
      }
      function word(t, x, y, font, ink, ls, halo) {
        c.font = font
        if (ls) {
          try {
            c.letterSpacing = ls + 'px'
          } catch (e) {}
        }
        c.lineWidth = halo || 2.4
        c.strokeStyle = '#fff'
        c.strokeText(t, x, y)
        c.fillStyle = ink
        c.fillText(t, x, y)
        if (ls) {
          try {
            c.letterSpacing = '0px'
          } catch (e) {}
        }
      }
      P.lands.forEach(function (l) {
        var f = F.land.replace('8.2', String(8.2 * l.big)),
          w = tw(l.t, f, 1.5 * l.big)
        word(l.t, l.x - w / 2, l.y + 3 * l.big, f, '#4d4d4d', 1.5 * l.big)
      })
      P.areas.forEach(function (a) {
        word(a.t, a.x, a.y, F.area, '#5a5a5a', 1.2, 2)
      })
      P.dots.forEach(function (p) {
        if (p.hide) return
        var r = p.star ? 2.9 : 2
        c.fillStyle = '#fff'
        c.strokeStyle = '#000'
        c.lineWidth = 0.8
        if (COL && p.star) {
          c.beginPath()
          c.arc(p.qx, p.qy, r + 2.2, 0, 6.2832)
          c.fillStyle = '#e9b44c'
          c.fill()
        }
        if (p.category === 'Mountain') {
          c.beginPath()
          c.moveTo(p.qx, p.qy - r - 0.8)
          c.lineTo(p.qx + r + 0.6, p.qy + r)
          c.lineTo(p.qx - r - 0.6, p.qy + r)
          c.closePath()
          c.fillStyle = '#000'
          c.fill()
        } else {
          c.beginPath()
          c.arc(p.qx, p.qy, r, 0, 6.2832)
          c.fillStyle = '#000'
          c.fill()
          if (p.star) {
            c.beginPath()
            c.arc(p.qx, p.qy, r + 1.7, 0, 6.2832)
            if (!COL) c.stroke()
          }
        }
      })
      P.names.forEach(function (n) {
        word(n.t, n.x, n.y, n.f, '#000')
      })
      /* the part drawn large on a later page, framed and told */
      ;(marks || []).forEach(function (m) {
        var a = P.px(m.x - m.hX),
          b = P.py(m.z - m.hZ),
          w = P.px(m.x + m.hX) - a,
          h = P.py(m.z + m.hZ) - b,
          t = m.t.toUpperCase(),
          lw = tw(t, F.num)
        c.strokeStyle = '#000'
        c.lineWidth = 0.9
        c.strokeRect(a, b, w, h)
        c.fillStyle = '#000'
        c.fillRect(a - 0.45, b - 11.5, lw + 8, 11.5)
        c.font = F.num
        c.fillStyle = '#fff'
        c.fillText(t, a + 3.5, b - 3)
      })
      /* the measure of the page, and its frame */
      var kmPx = (2 * P.hX * KM) / mw,
        want = (150 * kmPx) / 1.609344,
        nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000],
        mi = nice[0]
      nice.forEach(function (v) {
        if (v <= want) mi = v
      })
      var bar = (mi * 1.609344) / kmPx,
        bx = 12,
        by = mh - 14,
        lab = mi + (mi === 1 ? ' mile' : ' miles') + ' · ' + Math.round(mi * 1.609344) + ' km'
      c.fillStyle = '#fff'
      c.fillRect(bx - 6, by - 17, Math.max(bar, tw(lab, F.num)) + 12, 25)
      c.strokeStyle = '#000'
      c.lineWidth = 0.9
      c.beginPath()
      c.moveTo(bx, by - 3)
      c.lineTo(bx, by)
      c.lineTo(bx + bar, by)
      c.lineTo(bx + bar, by - 3)
      c.stroke()
      c.font = F.num
      c.fillStyle = '#000'
      c.fillText(lab, bx, by - 7)
      /* what each kind of line is */
      var kinds = []
      if (hasB)
        kinds.push(COL ? ['Border', '#7a6f5c', 0.8, []] : ['Border', '#6a6a6a', 0.7, [3.2, 2.2]])
      if (RIVERS.length) kinds.push(['River', COL ? '#4f8fa6' : '#4a4a4a', 1.1, []])
      ;['Roman road', 'Roman road, course conjectured', 'Roman road, possible'].forEach(
        function (t, cg) {
          if (P.roads[cg]) kinds.push([t, COL ? '#3d3a33' : '#000', 0.75, ROADASH[cg]])
        }
      )
      if (journey) kinds.push(['Journey', COL ? '#9c3b1c' : '#000', 1.5, [5, 3]])
      if (kinds.length) {
        var lw = 0
        kinds.forEach(function (q) {
          lw = Math.max(lw, tw(q[0], F.num))
        })
        var ly = by - 22 - kinds.length * 11
        c.fillStyle = '#fff'
        c.fillRect(bx - 6, ly - 4, 30 + lw + 12, kinds.length * 11 + 6)
        c.lineCap = 'butt'
        kinds.forEach(function (q, k) {
          var yy = ly + 4 + k * 11
          c.strokeStyle = q[1]
          c.lineWidth = q[2]
          c.setLineDash(q[3])
          c.beginPath()
          c.moveTo(bx, yy)
          c.lineTo(bx + 24, yy)
          c.stroke()
          c.setLineDash([])
          c.fillStyle = '#000'
          c.font = F.num
          c.fillText(q[0], bx + 30, yy + 3)
        })
        c.lineCap = 'round'
      }
      c.fillStyle = '#fff'
      c.fillRect(mw - 24, 6, 18, 26)
      c.fillStyle = '#000'
      c.beginPath()
      c.moveTo(mw - 15, 9)
      c.lineTo(mw - 11, 19)
      c.lineTo(mw - 19, 19)
      c.closePath()
      c.fill()
      c.font = F.num
      c.fillText('N', mw - 17.5, 28.5)
      c.strokeStyle = '#000'
      c.lineWidth = 1
      c.strokeRect(0.5, 0.5, mw - 1, mh - 1)
      return cvs
    }
    /* the sheets of paper: the whole map, then a sheet for each crowded part */
    box.innerHTML = ''
    var pics = []
    var title = focusPlaces
      ? passage.reference
      : journey
        ? journey.name
        : show.mode === 'book' && show.book
          ? show.book
          : era.on && per
            ? per.name
            : 'The lands of the Bible'
    var sub = journey
      ? journey.era || ''
      : show.mode === 'book' && show.book
        ? era.on && per
          ? per.name + ', ' + formatDates(per.dates)
          : ''
        : era.on && per
          ? formatDates(per.dates) + ' · ' + per.ref
          : ''
    function leaf(L, big, small, mk) {
      var P = L.P,
        cvs = render(P, mk),
        pg = el('div', 'paper__page'),
        head = el('div', 'paper__head'),
        sm = el('span', '', small)
      head.appendChild(el('b', '', big))
      head.appendChild(sm)
      if (ROADS && (P.roads[0] || P.roads[1] || P.roads[2]))
        sm.appendChild(
          el(
            'i',
            '',
            ROADS.credit + ' \u00b7 itiner-e.org \u00b7 creativecommons.org/licenses/by/4.0'
          )
        )
      var row = el('div', 'paper__row'),
        pic = new Image()
      pic.alt = ''
      pic.width = P.mw
      pic.height = P.mh
      pic.src = cvs.toDataURL('image/png')
      row.appendChild(pic)
      pics.push(pic)
      if (P.key.length) {
        var kb = el('div', 'paper__keybox'),
          key = el('ol', 'paper__key' + (L.two ? ' two' : ''))
        key.style.fontSize = L.kf + 'px'
        P.key.forEach(function (n) {
          key.appendChild(el('li', '', n))
        })
        kb.appendChild(key)
        row.appendChild(kb)
      }
      pg.appendChild(head)
      pg.appendChild(row)
      box.appendChild(pg)
    }
    leaf(M, title, (sub ? sub + ' · ' : '') + 'The Anselm Project Bible Atlas', marks)
    details.forEach(function (D, i) {
      var first = D.P.dots.filter(function (d) {
        return !d.hide
      })[0]
      leaf(
        D,
        first && D.P.hX * KM < 200 ? 'Around ' + first.name : title,
        title +
          ' · Page ' +
          (i + 2) +
          ', enlarged from page ' +
          D.from +
          ' · The Anselm Project Bible Atlas',
        i ? null : marks2
      )
    })
    return pics
  }
  addEventListener('beforeprint', function () {
    paperDraw()
  })
  function printAs(ink) {
    INK = ink
    $('pick').hidden = true
    $('print').setAttribute('aria-expanded', 'false')
    Promise.all([masks(), sharpen()])
      .catch(function () {})
      .then(function () {
        return Promise.all(
          paperDraw().map(function (im) {
            return im.decode ? im.decode().catch(function () {}) : null
          })
        )
      })
      .then(function () {
        window.print()
      })
  }
  $('print').setAttribute('aria-haspopup', 'menu')
  $('print').setAttribute('aria-expanded', 'false')
  $('print').addEventListener('click', function (e) {
    e.stopPropagation()
    var on = $('pick').hidden
    $('pick').hidden = !on
    $('print').setAttribute('aria-expanded', String(on))
    if (on) $('pick').querySelector('button').focus()
  })
  $('pick').addEventListener('click', function (e) {
    var b = e.target.closest('button')
    e.stopPropagation()
    if (b) printAs(b.dataset.ink)
  })
  document.addEventListener('click', function () {
    if (!$('pick').hidden) {
      $('pick').hidden = true
      $('print').setAttribute('aria-expanded', 'false')
    }
  })
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('pick').hidden) {
      $('pick').hidden = true
      $('print').setAttribute('aria-expanded', 'false')
      $('print').focus()
    }
  })
  landed
    .then(function () {
      return load('eras')
    })
    .then(erasBegin)
    .catch(function (e) {
      console.error(e)
    })
  const placeId = params.get('place')
  const extraSite = placeId?.startsWith('study-')
    ? json('/atlas/map/place/' + encodeURIComponent(placeId))
        .then((data) => data.site)
        .catch(() => null)
    : null
  Promise.all([landed, load('locations'), load('figure-journeys'), extraSite, document.fonts.ready])
    .then(function ([, data, figures, site]) {
      if (site) data.locations.push(site)
      JOURNEYS = [
        ...figures.journeys.map((j) => ({ ...j, ids: j.stops.map((stop) => stop.place) })),
        ...data.journeys.map((j) => ({ ...j, year: JYEAR[j.id] })),
      ]
      PLACES = [...data.locations, ...figures.locations].filter(function (p) {
        return typeof p.lat === 'number' && typeof p.lng === 'number'
      })
      PLACES.sort(function (a, b) {
        return b.references.length - a.references.length
      })
      PLACES.forEach(function (p, i) {
        p.rank = i
        p.x = wx(p.lng)
        p.z = wz(p.lat)
        p.hk = Math.max(0, heightKm(p.lng, p.lat))
        byId[p.id] = p
        p.star = !!STAR[p.id]
        if (p.star) STARS.push(p)
        var b = el('button', 'mk small t-' + p.category + (p.star ? ' star' : ''))
        b.type = 'button'
        b.appendChild(el('i'))
        b.appendChild(el('b', '', p.name))
        // The Places and Search tools expose the same choices without hundreds of tab stops.
        b.classList.toggle('uncertain', p.uncertain)
        b.tabIndex = -1
        b.setAttribute('aria-label', p.name)
        b.addEventListener('click', function () {
          if (measuring()) addStop(p)
          else pick(p)
        })
        p.el = b
        marks.appendChild(b)
      })
      measureLabels()
      $('quick').hidden = false
      $('doors').hidden = false
      document.body.classList.add('placed')
      dirty = true

      const want = byId[placeId]
      const figure = params.get('figure')
      const trip = JOURNEYS.filter((j) => j.figure === figure)[Number(params.get('journey') ?? 0)]
      if (want && PLACES.includes(want)) pick(want)
      else if (trip && !params.has('ref')) walk(trip)
      else if (params.get('view') === 'journeys') {
        setOpen('journeys')
        tab('journeys')
      } else startPassage()
    })
    .catch(function (e) {
      console.error(e)
      fail('The atlas could not be opened.')
    })
})()
