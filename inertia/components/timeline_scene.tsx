import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import {
  DirectionalLight,
  AmbientLight,
  Mesh,
  MeshLambertMaterial,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

import { barHeight, rowHeight, type TimelineBar } from '~/lib/chronology_layout'

// One orthographic unit is one CSS pixel. Keep the WebGL buffer the size of the
// viewport even when the entire chronology is open, and render only on changes.
function createScene(canvas: HTMLCanvasElement, scroller: HTMLElement) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return null
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const scene = new Scene()
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, 100)
  camera.position.z = 50
  const light = new DirectionalLight(0xfff8e7, 2)
  light.position.set(-2, 5, 5)
  scene.add(light, new AmbientLight(0xffffff, 1.85))
  // Stretch only the flat middle. Rounded ends and lighting stay the same at every zoom.
  const template = new RoundedBoxGeometry(8, barHeight, 8, 2, 4)
  const vertices = template.getAttribute('position')
  const colors = vertices.clone()
  for (let i = 0; i < vertices.count; i++) {
    const shade = 1 + vertices.getX(i) * 0.06 + vertices.getY(i) / 160
    colors.setXYZ(i, shade, shade, shade)
  }
  template.setAttribute('color', colors)
  const meshes: Mesh<RoundedBoxGeometry, MeshLambertMaterial>[] = []
  function draw() {
    camera.position.y = -scroller.scrollTop
    renderer.render(scene, camera)
  }
  function resize() {
    camera.right = scroller.clientWidth
    camera.bottom = -scroller.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(camera.right, -camera.bottom)
    draw()
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(scroller)
  canvas.addEventListener('webglcontextrestored', resize)
  scroller.addEventListener('scroll', draw)
  return {
    update(bars: TimelineBar[]) {
      while (meshes.length < bars.length) {
        const mesh = new Mesh(template.clone(), new MeshLambertMaterial({ vertexColors: true }))
        meshes.push(mesh)
        scene.add(mesh)
      }
      meshes.forEach((mesh, index) => {
        const bar = bars[index]
        mesh.visible = !!bar
        if (!bar) return
        mesh.material.color.set(bar.color)
        mesh.position.set(bar.left + bar.width / 2, -(bar.row + 0.5) * rowHeight, 0)
        if (mesh.userData.width === bar.width) return
        mesh.userData.width = bar.width
        const position = mesh.geometry.getAttribute('position')
        for (let i = 0; i < vertices.count; i++) {
          const x = vertices.getX(i)
          position.setX(i, x + (Math.sign(x) * (bar.width - 8)) / 2)
        }
        position.needsUpdate = true
        mesh.geometry.computeBoundingSphere()
      })
      draw()
    },
    dispose() {
      scroller.removeEventListener('scroll', draw)
      observer.disconnect()
      canvas.removeEventListener('webglcontextrestored', resize)
      template.dispose()
      for (const mesh of meshes) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      renderer.dispose()
    },
  }
}

export default function TimelineScene({
  bars,
  scroller,
}: {
  bars: TimelineBar[]
  scroller: RefObject<HTMLDivElement | null>
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<ReturnType<typeof createScene>>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const surface = canvas.current!
    const lost = () => setReady(false)
    const restored = () => setReady(true)
    surface.addEventListener('webglcontextlost', lost)
    surface.addEventListener('webglcontextrestored', restored)
    scene.current = createScene(surface, scroller.current!)
    if (scene.current) restored()
    return () => {
      surface.removeEventListener('webglcontextlost', lost)
      surface.removeEventListener('webglcontextrestored', restored)
      scene.current?.dispose()
    }
  }, [scroller])
  // Paint the meshes in the same frame as the HTML labels during a pan.
  useLayoutEffect(() => {
    if (ready) scene.current?.update(bars)
  }, [bars, ready])
  return <canvas className="ct-scene" data-ready={ready} ref={canvas} aria-hidden="true" />
}
