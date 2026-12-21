// Illustrative models in the terrain's orthographic coordinate system. Keep the
// ground anchor separate so relief changes never stretch a tree or an animal.
const vertex = `#version 300 es
  layout(location=0) in vec3 anchor;
  layout(location=1) in vec3 offset;
  layout(location=2) in vec4 color;
  uniform mat4 view;
  uniform float relief, size;
  out vec3 position;
  out vec4 tint;
  void main() {
    position = anchor * vec3(1., relief, 1.) + offset * size;
    gl_Position = view * vec4(position, 1.);
    tint = color;
  }`
const fragment = `#version 300 es
  precision highp float;
  in vec3 position;
  in vec4 tint;
  out vec4 pixel;
  void main() {
    vec3 normal = normalize(cross(dFdx(position), dFdy(position)));
    float sun = dot(normal, normalize(vec3(-.62, .85, -.52)));
    float light = tint.a < 1. ? 1. : .78 + .36 * sun;
    pixel = vec4(tint.rgb * light, tint.a);
  }`

const tau = 2 * Math.PI
const { sin, cos } = Math

// Each model faces along local +x. Dimensions below are in map units,
// roughly one pixel at the initial Land zoom on a laptop.
function mesh() {
  let data = new Float32Array(65536)
  let cursor = 0
  let anchor, scale, c, s
  function at(origin, unit, heading = 0) {
    anchor = origin
    scale = unit / 270
    c = cos(heading)
    s = sin(heading)
  }
  function triangle(color, a, b, d, alpha = 1) {
    if (cursor + 30 > data.length) {
      const larger = new Float32Array(data.length * 2)
      larger.set(data)
      data = larger
    }
    for (const [x, y, z] of [a, b, d]) {
      data.set(anchor, cursor)
      cursor += 3
      data[cursor++] = (x * c - z * s) * scale
      data[cursor++] = y * scale
      data[cursor++] = (x * s + z * c) * scale
      data[cursor++] = (color >> 16) / 255
      data[cursor++] = ((color >> 8) & 255) / 255
      data[cursor++] = (color & 255) / 255
      data[cursor++] = alpha
    }
  }
  // Join polygon rings to make faceted trunks, tapered limbs and bodies.
  function loft(color, rings, sides = 6, horizontal = false) {
    let last
    for (const [x, y, z, width, depth = width] of rings) {
      const ring = []
      for (let i = 0; i < sides; i++) {
        const angle = (i * tau) / sides
        const r = width * cos(angle)
        ring.push([horizontal ? x : x + r, horizontal ? y + r : y, z + depth * sin(angle)])
      }
      if (last) {
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides
          const paint = Array.isArray(color) ? color[i] : color
          triangle(paint, last[i], ring[i], ring[j])
          triangle(paint, last[i], ring[j], last[j])
        }
      }
      last = ring
    }
  }
  function oval(color, x, y, z, w, h, d) {
    loft(
      color,
      [
        [x, y - h, z, 0],
        [x, y - h * 0.24, z, w, d],
        [x, y + h * 0.48, z, w * 0.86, d * 0.86],
        [x, y + h, z, 0],
      ],
      5
    )
  }
  function shadow(w, d, x = 0, z = 0, y = 1, color = 0x382519, opacity = 0.28) {
    const point = (a) => [x + w * cos(a), y, z + d * sin(a)]
    for (let i = 0; i < 10; i++)
      triangle(color, [x, y, z], point((i * tau) / 10), point(((i + 1) * tau) / 10), opacity)
  }
  function takeVertices() {
    const vertices = data.subarray(0, cursor)
    cursor = 0
    return vertices
  }
  return { takeVertices, at, triangle, loft, oval, shadow }
}

// Small groves leave the ridgelines, sites and journeys legible.
const groves = [
  // Lebanon, Galilee and the highlands of Gilead
  [35.86, 34.25, 10],
  [35.72, 33.92, 8],
  [35.54, 33.56, 6],
  [35.77, 33.34, 5],
  [35.38, 33.11, 7],
  [35.28, 32.97, 4],
  [35.73, 32.78, 5],
  [35.87, 32.47, 8],
  [36.35, 33.13, 4],
  [35.08, 32.67, 5],
  [35.25, 32.51, 5],
  // Olive groves
  [34.98, 32.31, 4, 1],
  [35.24, 32.15, 5, 1],
  [35.03, 32.01, 4, 1],
  [34.87, 31.69, 4, 1],
  [35.13, 31.52, 5, 1],
  [35.9, 32.16, 5, 1],
  [35.81, 31.57, 4, 1],
  [34.72, 31.51, 3, 1],
  [35.69, 31.22, 3, 1],
  [36.4, 33.56, 4, 1],
  // Date palms in the Jordan valley, along the coast and at desert oases
  [35.54, 32.26, 4, 2],
  [35.46, 31.91, 3, 2],
  [35.39, 30.93, 4, 2],
  [34.21, 31.18, 4, 2],
  [33.22, 30.87, 3, 2],
  [34.81, 30.81, 3, 2],
  [35.45, 30.39, 3, 2],
  [36.76, 31.82, 3, 2],
  [34.94, 29.65, 3, 2],
  [32.4, 30.68, 5, 2],
  [31.28, 30.05, 6, 2],
  [31.48, 30.57, 5, 2],
]

function woodland(ground) {
  const trees = mesh()
  let seed = 31
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const [lon, lat, count, kind] of groves) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        radius = (kind === 2 ? 0.069 : 0.049) * Math.sqrt(i)
      const root = ground(lon + cos(a) * radius, lat + sin(a) * radius * 0.76)
      if (root[1] === 0) continue
      trees.at(root, 0.72 + random() * 0.52)
      trees.shadow(7, 4, 3, 2)
      trees.loft(
        0x784329,
        [
          [0, -3, 0, 1.45],
          [0, kind === 2 ? 15 : 9, 0, 0.85],
        ],
        5
      )
      if (kind === 2) {
        for (let f = 0; f < 9; f++) {
          const angle = a + f * 2.4,
            rise = f % 2 ? 4 : 0
          const leaf = (r, h, side) => [
            r * cos(angle) - side * sin(angle),
            h,
            r * sin(angle) + side * cos(angle),
          ]
          const left = leaf(5, 16 + rise, -2),
            right = leaf(5, 16 + rise, 2)
          const green = f % 2 ? 0xa6ad48 : 0x588144
          trees.triangle(green, [0, 13, 0], left, right)
          trees.triangle(green, left, right, leaf(10, 9 + rise, 0))
        }
      } else if (kind === 1) {
        trees.oval(0x567146, -2, 9, 0, 6, 6, 6)
        trees.oval(0x8a9c47, 3, 11, 1, 5, 6, 5)
      } else {
        trees.loft(0x326351, [
          [0, 4, 0, 0],
          [0, 6, 0, 7],
          [0, 17, 0, 0],
        ])
        trees.loft(random() < 0.5 ? 0x538152 : 0x44715a, [
          [0, 10, 0, 0],
          [0, 11, 0, 5],
          [0, 22, 0, 0],
        ])
      }
    }
  }
  return trees
}

function camel(model, step, blanket) {
  const { loft, oval, shadow, triangle } = model
  const hide = 0xc68142,
    dark = 0x804226
  const bob = 0.5 * sin(2 * step)
  shadow(14, 4, 3, 2)
  // A pacing gait, with the hind foot on each side advancing first.
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const phase = step - end * 0.44
      const reach = 3.4 * side * sin(phase)
      const lift = Math.max(0, side * cos(phase)) * 2
      const x = end * 6,
        z = side * 2.3
      loft(
        side === 1 ? hide : dark,
        [
          [x + reach, lift - 1, z, 1.2],
          [x + reach, lift + 1, z, 0.76],
          [x + reach * 0.48 - 1, 6, z, 1],
          [x, 13 + bob, z, 2.1],
        ],
        4
      )
    }
  }
  oval(hide, 0, 14 + bob, 0, 10, 5.5, 4.7)
  loft(hide, [
    [-1, 15 + bob, 0, 7, 4],
    [-1, 21 + bob, 0, 4, 2.8],
    [0, 24 + bob, 0, 0],
  ])
  // Woven cloth draped across the hump, with a gold hem.
  for (const side of [-1, 1]) {
    const left = [-6, 12 + bob, 5 * side],
      right = [4, 12 + bob, 5 * side]
    const ridge = [0, 24.5 + bob, 0]
    triangle(blanket, left, [-4, 21 + bob, side * 3.5], ridge)
    triangle(blanket, left, right, ridge)
    triangle(blanket, right, [3, 21 + bob, side * 3.5], ridge)
    triangle(0xffcc6a, left, right, [0, 10 + bob, side * 5])
  }
  loft(hide, [
    [6, 10 + bob, 0, 2.6],
    [10, 14 + bob, 0, 3.4],
    [13, 19 + bob, 0, 2.1],
    [13, 25 + bob, 0, 2],
  ])
  oval(0xe5a85c, 15, 25 + bob, 0, 4.3, 2.5, 2.3)
  oval(dark, 18, 24 + bob, 0, 1.9, 1.4, 1.8)
  triangle(dark, [12, 26 + bob, 0], [14, 26 + bob, 0], [11, 30 + bob, 0])
  triangle(dark, [-8, 16 + bob, 0], [-10, 14 + bob, 0], [-12, 6 + bob, 1.5 * sin(step)])
}

function caravans(model, ground, time) {
  // Slow circuits in the Negev, Transjordan and Sinai.
  for (const [lon, lat, start, count] of [
    [34.47, 30.61, 0, 3],
    [36.28, 31.53, Math.PI, 3],
    [33, 29.76, 0.4, 2],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = start + time * 0.04 - i * 0.32
      const root = ground(lon + 0.54 * sin(a), lat + 0.16 * cos(a) + 0.13 * sin(a))
      const heading = Math.atan2(0.16 * sin(a) - 0.13 * cos(a), 0.46 * cos(a))
      model.at(root, i === 2 ? 0.81 : 1, heading)
      camel(model, time * 3.4 + i * 2.2, i === 1 ? 0x226060 : 0xb53c24)
    }
  }
}

function birds(model, ground, time) {
  for (const [lon, lat, phase, count] of [
    [34.42, 32.56, 2.05, 5],
    [35.91, 32.05, 4.2, 4],
    [34.74, 30.9, 1, 3],
  ]) {
    for (let i = 0; i < count; i++) {
      const angle = phase + time * 0.22 - i * 0.27
      const radius = 0.52 + (i % 2) * 0.11 + 0.03 * sin(time * 0.8 + i)
      const root = ground(lon + radius * cos(angle), lat + radius * 0.72 * sin(angle))
      // Maintain clearance over the ridges even at maximum relief.
      root[1] = 1.5
      model.at(root, 1, Math.atan2(-0.72 * cos(angle), -0.85 * sin(angle)))
      const height = 36 + 4 * sin(angle * 3 + i)
      const cycle = time * 7.2 + i * 1.87
      const effort = Math.max(0, sin(time * 1.4 + i * 0.6))
      const flap = sin(cycle) * effort
      const white = 0xfffae1,
        ink = 0x192d37
      model.oval(white, 0, height, 0, 6, 1.5, 1.6)
      model.oval(white, 5, height + 1, 0, 1.9, 1.8, 1.6)
      model.triangle(0xffae3a, [6, height, 0], [6, height + 2, 0], [9, height + 0.3, 0])
      model.triangle(white, [-8, height, 2.4], [-8, height, -2.4], [0, height, 0])
      for (const side of [-1, 1]) {
        const bend = height + 2.6 + flap * 4
        const elbow = [2, bend, 8 * side],
          trailing = [-3, bend - 0.6, 8 * side]
        const tip = [-6, height + 9 * effort * sin(cycle - 0.5), (16 - 3 * flap * flap) * side]
        model.triangle(white, [3, height, 0], elbow, [-3, height, 0])
        model.triangle(white, [-3, height, 0], trailing, elbow)
        model.triangle(ink, elbow, trailing, tip)
      }
    }
  }
}

function greatFish(model, ground, time) {
  // One pass off Joppa. The terrain depth buffer clips the body at sea level.
  const t = (time % 24) - 1
  if (t < 0 || t > 8) return
  const { triangle, loft, oval, shadow } = model
  const origin = ground(34.02 + 0.088 * t, 32.49 + 0.04 * t)
  origin[1] = 0
  model.at(origin, 1, -0.49)
  const arc = (Math.PI * t) / 8
  const y = 61 * sin(arc) - 48
  const pitch = 0.58 * cos(arc)
  const beat = sin(t * 4)
  function point(x, h, z) {
    return [
      x * cos(pitch) - h * sin(pitch),
      y + x * sin(pitch) + h * cos(pitch),
      z + beat * 9 * Math.max(0, -x / 60) ** 2,
    ]
  }
  const blue = 0x216180,
    teal = 0x43b9b7,
    cream = 0xffe5ae,
    gold = 0xffbd4b
  shadow(47, 13, 3, 5, 0.45, 0x0a3447, 0.34 * sin(arc))
  loft(
    [blue, teal, cream, cream, cream, cream, teal, blue],
    [
      [...point(-41, 0, 0), 3, 2],
      [...point(-26, 1, 0), 7, 6],
      [...point(-6, 2, 0), 15, 12],
      [...point(18, 0, 0), 17, 14],
      [...point(35, 0, 0), 12, 10],
      [...point(45, -3, 0), 0],
    ],
    8,
    true
  )
  triangle(gold, point(-18, 11, 0), point(-13, 27, 0), point(10, 16, 0))
  triangle(blue, point(-18, 11, 0), point(-22, 24, 0), point(-13, 27, 0))
  for (const side of [-1, 1]) {
    const tip = point(-59, side * 19, side * 6)
    triangle(gold, point(-38, 0, 0), tip, point(-48, 0, 0))
    triangle(blue, point(-38, 0, 0), tip, point(-44, side * 12, side * 4))
    triangle(gold, point(13, 5, side * 13), point(9, -4, side * 12), point(-10, 0, side * 26))
    oval(cream, ...point(30, 5, side * 10), 3.6, 3.6, 2)
    oval(0x102938, ...point(30, 5.5, side * 11.5), 2.3, 2.3, 1.6)
  }
  // A short spray breaks away from the head on surfacing and the tail on diving.
  for (let i = 0; i < 16; i++) {
    const age = t - (t < 4 ? 1.12 : 6.15) - (i % 5) * 0.09
    if (age < 0 || age > 0.9) continue
    const h = (55 + i * 3) * age * (0.9 - age)
    const x = (t < 4 ? 30 : -28) + age * (cos(i * 2.4) * 30 - 24)
    oval(0xecfff7, x, h, sin(i * 2.4) * (10 + age * 26), 1.3, 2, 1.3)
  }
  // Broken foam rings expand from the entry and exit points.
  for (let i = 0; i < 5; i++) {
    const age = t - 0.55 - i * 1.14
    if (age < 0 || age > 2.75) continue
    const r = 13 + age * 16,
      alpha = 0.9 * (1 - age / 2.75)
    const at = (a, w) => [22 - i * 9 - age * 23 + cos(a) * (r + w) * 1.35, 0.8, sin(a) * (r + w)]
    for (let j = 0; j < 40; j++) {
      if ((j + i) % 7 === 0) continue
      const a = (j * tau) / 40,
        b = ((j + 1) * tau) / 40
      triangle(0xe4fffa, at(a, 0), at(a, 2), at(b, 0), alpha)
      triangle(0xe4fffa, at(a, 2), at(b, 2), at(b, 0), alpha)
    }
  }
}

// Two batches share the land's depth buffer. Rebuild the groves only when
// sharper elevation data arrives. Only the animals stream new vertices.
export function createScenery(gl, shader, wx, wz, heightKm) {
  const program = gl.createProgram()
  gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex))
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program))
  const view = gl.getUniformLocation(program, 'view')
  const relief = gl.getUniformLocation(program, 'relief')
  const size = gl.getUniformLocation(program, 'size')
  const ground = (lon, lat) => [wx(lon), heightKm(lon, lat), wz(lat)]

  function batch(usage) {
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i === 2 ? 4 : 3, gl.FLOAT, false, 40, i * 12)
    }
    let count = 0
    return (model) => {
      gl.bindVertexArray(vao)
      if (model) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        const vertices = model.takeVertices()
        gl.bufferData(gl.ARRAY_BUFFER, vertices, usage)
        count = vertices.length / 10
      }
      gl.drawArrays(gl.TRIANGLES, 0, count)
    }
  }
  const trees = batch(gl.STATIC_DRAW),
    animals = batch(gl.STREAM_DRAW)
  const wildlife = mesh()
  let lastHoly, lastWide
  return (matrix, span, elevation, seconds, holy, wide) => {
    const refresh = holy !== lastHoly || wide !== lastWide
    lastHoly = holy
    lastWide = wide
    caravans(wildlife, ground, seconds)
    birds(wildlife, ground, seconds)
    greatFish(wildlife, ground, seconds)
    gl.useProgram(program)
    gl.uniformMatrix4fv(view, false, matrix)
    gl.uniform1f(relief, elevation)
    // Let models grow gently on zoom, then taper away at continental scale.
    gl.uniform1f(size, Math.min(1.2, Math.sqrt(span / 1.55)) * Math.min(1, (6 - span) / 2))
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    trees(refresh ? woodland(ground) : null)
    animals(wildlife)
    gl.disable(gl.BLEND)
  }
}
