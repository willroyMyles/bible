import { action, link, node, reader } from './study.js'

const scenes = [
  [
    'David’s city',
    -1000,
    '2 Samuel 5:7',
    'David takes the stronghold of Zion. The compact settlement here illustrates the biblical narrative. Its extent is debated.',
  ],
  [
    'Solomon’s Temple',
    -950,
    '1 Kings 6:1',
    'The First Temple rises above the settlement. The sanctuary and its porch are inspired by the description in 1 Kings 6.',
  ],
  [
    'Babylonian destruction',
    -586,
    '2 Kings 25:9',
    'The Babylonian army burns the sanctuary and houses and breaches the walls.',
  ],
  [
    'Second Temple',
    -515,
    'Ezra 6:15',
    'The returned community completes a new sanctuary. Details of the early Second Temple are especially uncertain.',
  ],
  [
    'Jerusalem in Jesus’ ministry',
    30,
    'Mark 13:1',
    'A large platform and colonnades suggest the expanded Herodian temple complex visited by Jesus.',
  ],
  [
    'Roman destruction',
    70,
    null,
    'Roman forces destroy the sanctuary in AD 70. Portions of the platform survive.',
  ],
]

// Illustrative geometry in local model units. No surveyed footprint is implied.
function build(stage) {
  const vertices = []
  function face(a, b, c, d, color, shade) {
    const rgb = color.map((x) => (x * shade) / 255)
    for (const point of [a, b, c, a, c, d]) vertices.push(...point, ...rgb)
  }
  const limestone = [233, 209, 165],
    pale = [255, 244, 211],
    gold = [211, 148, 52],
    ash = [133, 115, 97]
  const ruined = stage === 2 || stage === 5
  const late = stage >= 4
  function box(x, z, w, d, y, h, material = limestone) {
    const corners = (level) => [
      [x - w / 2, level, z - d / 2],
      [x + w / 2, level, z - d / 2],
      [x + w / 2, level, z + d / 2],
      [x - w / 2, level, z + d / 2],
    ]
    const top = corners(y + h),
      base = corners(y)
    face(...top, material, 1)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(base[i], base[j], top[j], top[i], material, [0.62, 0.53, 0.8, 0.92][i])
    }
  }
  const ridge = (x, z) =>
    2.8 * Math.exp(-((x - 1) ** 2 / 28 + (z * z) / 145)) +
    1.3 * Math.exp(-((x + 7) ** 2 / 11 + (z * z) / 88))
  const land = (x, z) => [x, ridge(x, z), z]
  for (let x = -11; x < 11; x += 0.5)
    for (let z = -12; z < 12; z += 0.5) {
      const v = ridge(x, z)
      face(
        land(x, z),
        land(x + 0.5, z),
        land(x + 0.5, z + 0.5),
        land(x, z + 0.5),
        [175, 161, 112],
        0.84 + 0.08 * v + 0.32 * (v - ridge(x + 0.5, z)) + 0.025 * Math.sin(x * 18 + z * 3)
      )
    }
  let seed = 12
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const width = late ? 6 : stage === 0 ? 2 : 3
  for (let i = -width; i <= width; i++)
    for (let j = -7; j <= 8; j++) {
      const x = i * 0.95 + (late ? -1 : 1),
        z = j * 1.06
      if (
        (z < 1 && x > -3) ||
        (z < 0 && !late) ||
        Math.abs(i) > width - Math.max(0, j - 5) * 0.56 ||
        random() < 0.22
      )
        continue
      const y = ridge(x, z)
      const h = 0.45 + random() * 0.83
      const stone = ruined ? ash : random() < 0.5 ? limestone : [211, 181, 137]
      box(x, z, 0.76, 0.83, y - 0.35, ruined ? h * 0.52 : h, stone)
      if (!ruined) {
        box(x, z, 0.8, 0.87, y + h - 0.35, 0.065, pale)
        box(x + 0.1, z + 0.42, 0.16, 0.025, y - 0.09, 0.33, ash)
      }
    }
  const half = late ? 4.6 : 2.65
  for (let i = 0; i < 18; i++) {
    const z = 8.8 - i * 0.95
    if (z < 0 && stage === 0) break
    for (const side of [-1, 1]) {
      const x = 1 + side * (half - Math.max(0, z - 5) * 0.4)
      const y = ridge(x, z)
      const tower = i % 4 === 0
      box(
        x,
        z,
        tower ? 0.8 : 0.38,
        1.12,
        y - 0.5,
        ruined ? 0.38 + random() * 0.52 : tower ? 2.3 : 1.75,
        ruined ? ash : limestone
      )
    }
  }
  if (stage === 0) {
    box(1, 1, 3, 2, 2.4, 1.85)
    box(1, 1, 3.12, 2.1, 4.2, 0.16, pale)
  } else {
    const elevated = late ? 3.35 : 2.98
    const w = late ? 8 : 5,
      d = late ? 8.7 : 6
    box(1, -4, w, d, 0.7, elevated - 0.7, limestone)
    box(1, -4, w + 0.12, d + 0.12, elevated, 0.13, pale)
    if (ruined) {
      for (let i = 0; i < 95; i++) {
        box(
          1 + (random() - 0.5) * w,
          -4 + (random() - 0.5) * d,
          0.36,
          0.33,
          elevated + 0.13,
          random() * 0.46,
          ash
        )
      }
    } else {
      const y = elevated + 0.13,
        h = stage === 3 ? 1.3 : late ? 2.9 : 2.1
      box(0.6, -4, 2.6, 1.52, y, h, pale)
      box(0.6, -4, 2.7, 1.62, y + h, 0.12, gold)
      box(1.99, -4, 0.48, 2, y, h + 0.32, pale)
      box(1.99, -4, 0.56, 2.1, y + h + 0.32, 0.12, gold)
      box(2.25, -4, 0.04, 0.65, y, h * 0.72, ash)
      for (const s of [-1, 1]) box(2.3, -4 + s * 0.68, 0.16, 0.16, y, h * 0.91, gold)
      for (const side of [-1, 1]) {
        const z = -4 + side * (d / 2 - 0.27)
        for (let x = 1 - w / 2 + 0.28; x < 1 + w / 2; x += 0.5) box(x, z, 0.12, 0.12, y, 0.71, pale)
        box(1, z, w, 0.45, y + 0.71, 0.14, limestone)
      }
    }
  }
  return new Float32Array(vertices)
}

function renderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true })
  if (!gl) return null
  const program = gl.createProgram()
  function shader(type, source) {
    const sh = gl.createShader(type)
    gl.shaderSource(sh, source)
    gl.compileShader(sh)
    gl.attachShader(program, sh)
    gl.deleteShader(sh)
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
    layout(location=0) in vec3 p;
    layout(location=1) in vec3 color;
    uniform float angle;
    out vec3 lit;
    void main(){
      float c=cos(angle),s=sin(angle);
      float x=p.x*c-p.z*s, z=p.x*s+p.z*c;
      gl_Position=vec4(x/15.,(.8*(p.y-2.)-.6*z)/10.,-(.8*z+.6*p.y)/30.,1.);
      lit=color;
    }`
  )
  shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
    precision mediump float; in vec3 lit; out vec4 outColor;
    void main(){outColor=vec4(lit,1.);}`
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  const angle = gl.getUniformLocation(program, 'angle')
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  for (let i = 0; i < 2; i++) {
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12)
    gl.enableVertexAttribArray(i)
  }
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0.93, 0.89, 0.81, 1)
  let count = 0
  return (rotation, stage) => {
    if (stage !== undefined) {
      const data = build(stage)
      count = data.length / 6
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform1f(angle, rotation)
    gl.drawArrays(gl.TRIANGLES, 0, count)
  }
}

export function cityStudy(changeYear) {
  const group = node('details', 'study-more city')
  group.append(node('summary', '', 'Jerusalem through time · 3D'))
  group.addEventListener('toggle', () => {
    if (!group.open || group.childElementCount > 1) return
    const picker = node('select')
    picker.setAttribute('aria-label', 'Jerusalem period')
    scenes.forEach(([name], i) => picker.add(new Option(name, i)))
    const canvas = node('canvas')
    canvas.width = 900
    canvas.height = 600
    const caption = node('div', 'study-text')
    const draw = renderer(canvas)
    const rotation = node('input')
    rotation.type = 'range'
    rotation.min = -180
    rotation.max = 180
    rotation.value = 35
    rotation.setAttribute('aria-label', 'Rotate Jerusalem')
    const render = (stage) => draw?.((Number(rotation.value) * Math.PI) / 180, stage)
    rotation.oninput = () => render()
    canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
    canvas.onpointermove = (e) => {
      if (!canvas.hasPointerCapture(e.pointerId)) return
      rotation.value = ((Number(rotation.value) + e.movementX + 540) % 360) - 180
      render()
    }
    function show() {
      const stage = Number(picker.value)
      const [name, year, ref, text] = scenes[stage]
      canvas.setAttribute('aria-label', 'Schematic reconstruction · ' + name)
      render(stage)
      changeYear(year)
      caption.replaceChildren(node('p', '', text))
      if (ref) caption.append(link(ref, reader(ref)))
      caption.append(
        link(
          'Historical context · The Met',
          'https://www.metmuseum.org/es/perspectives/cyrus-and-the-judean-diaspora'
        )
      )
      if (stage >= 4)
        caption.append(
          link('Jerusalem model · Israel Museum', 'https://www.imj.org.il/ar/node/104')
        )
    }
    group.append(
      picker,
      node(
        'small',
        '',
        'Illustrative reconstruction. Buildings, terrain and walls are schematic, with uncertain locations and proportions.'
      )
    )
    if (draw) group.append(canvas, rotation)
    else group.append(node('p', '', '3D preview unavailable.'))
    group.append(caption)
    picker.onchange = show
    show()
  })
  return group
}
