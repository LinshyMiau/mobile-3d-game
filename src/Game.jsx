import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Edges, Stars } from '@react-three/drei'

export const LIMIT = 4 // half-width of the track
const COUNT = 24
const GAP = 7
const COLORS = ['#ff2bd6', '#ffd23f', '#9d5cff']
const SHOTS = 12
const MAX_SPEED = 14 // sideways
const MAX_ACCEL = 90
const randomX = () => (Math.random() * 2 - 1) * LIMIT

export default function Game({ running, target, scoreEl, firing, onCrash }) {
  const ship = useRef()
  const grid = useRef()
  const blocks = useRef([])
  const shots = useRef([])
  const state = useRef({ distance: 0, bonus: 0, velocity: 0, cooldown: 0, dead: false })
  const camera = useThree(s => s.camera)
  const size = useThree(s => s.size)

  // Widen the view on tall phone screens so the whole track stays visible
  useEffect(() => {
    camera.fov = size.width < size.height ? 82 : 62
    camera.lookAt(0, 0.5, -6)
    camera.updateProjectionMatrix()
  }, [camera, size])

  const layout = useMemo(
    () => Array.from({ length: COUNT }, (_, i) => ({ x: randomX(), z: -35 - i * GAP, color: COLORS[i % 3] })),
    []
  )

  useFrame((_, delta) => {
    const s = state.current
    if (!running || s.dead) return
    const dt = Math.min(delta, 0.05) // no tunnelling after a stall or tab switch
    const speed = Math.min(16 + s.distance * 0.025, 40)
    const step = speed * dt
    s.distance += step

    const p = ship.current
    const dx = target.current - p.position.x
    // ease toward the finger, never faster than the speed and acceleration caps
    const wanted = Math.sign(dx) * Math.min(MAX_SPEED, Math.sqrt(2 * MAX_ACCEL * Math.abs(dx)), Math.abs(dx) * 12)
    s.velocity += Math.max(-MAX_ACCEL * dt, Math.min(MAX_ACCEL * dt, wanted - s.velocity))
    p.position.x += s.velocity * dt
    p.rotation.z = -s.velocity * 0.035

    s.cooldown -= dt
    if (firing.current && s.cooldown <= 0) {
      const free = shots.current.find(shot => !shot.visible)
      if (free) {
        free.position.set(p.position.x, 0.1, -1)
        free.visible = true
        s.cooldown = 0.22
      }
    }
    const travel = 60 * dt
    for (const shot of shots.current) {
      if (!shot.visible) continue
      const z = shot.position.z
      const hit = blocks.current.find(b =>
        Math.abs(b.position.x - shot.position.x) < 0.95 &&
        z - b.position.z > -0.85 && z - travel - (b.position.z + step) < 0.85)
      shot.position.z = z - travel
      if (hit) {
        hit.position.z -= COUNT * GAP
        hit.position.x = randomX()
        s.bonus += 10
      }
      if (hit || shot.position.z < -60) shot.visible = false
    }
    grid.current.position.z = s.distance % 2

    for (const block of blocks.current) {
      const before = block.position.z
      block.position.z += step
      block.rotation.y += dt
      if (before < 0.9 && block.position.z > -0.9 && Math.abs(block.position.x - p.position.x) < 1) {
        s.dead = true
        onCrash(Math.floor(s.distance) + s.bonus)
        return
      }
      if (block.position.z > 8) {
        block.position.z -= COUNT * GAP
        // every third block aims at the player so standing still never works
        block.position.x = Math.random() < 0.33 ? p.position.x : randomX()
      }
    }
    if (scoreEl.current) scoreEl.current.textContent = Math.floor(s.distance) + s.bonus
  })

  return (
    <>
      <color attach="background" args={['#12062b']} />
      <fog attach="fog" args={['#12062b', 25, 75]} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 8, 5]} intensity={1.6} />
      <Stars radius={90} depth={30} count={600} factor={4} fade speed={0} />

      <group ref={grid}>
        <gridHelper args={[160, 80, '#22e6ff', '#3b1a78']} position={[0, -0.5, -60]} />
      </group>
      {[-1, 1].map(side => (
        <mesh key={side} position={[side * (LIMIT + 0.8), -0.4, -40]}>
          <boxGeometry args={[0.12, 0.12, 100]} />
          <meshBasicMaterial color="#22e6ff" />
        </mesh>
      ))}

      <group ref={ship}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1, 0.45]}>
          <coneGeometry args={[0.6, 1.5, 4]} />
          <meshStandardMaterial color="#0b6f88" emissive="#22e6ff" emissiveIntensity={0.3} flatShading />
          <Edges color="#aef8ff" />
        </mesh>
      </group>

      {Array.from({ length: SHOTS }, (_, i) => (
        <mesh key={i} ref={el => (shots.current[i] = el)} visible={false}>
          <boxGeometry args={[0.14, 0.14, 1.2]} />
          <meshBasicMaterial color="#aef8ff" />
        </mesh>
      ))}

      {layout.map((b, i) => (
        <mesh key={i} ref={el => (blocks.current[i] = el)} position={[b.x, 0.2, b.z]}>
          <octahedronGeometry args={[0.85, 0]} />
          <meshStandardMaterial color={b.color} emissive={b.color} emissiveIntensity={0.35} flatShading />
          <Edges color="#ffffff" />
        </mesh>
      ))}
    </>
  )
}
