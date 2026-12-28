import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'

export const LIMIT = 4 // half-width of the play area
const COUNT = 24
const GAP = 7
const SHOTS = 12
const MAX_SPEED = 14
const MAX_ACCEL = 90
const TYPES = {
  crystal: { hp: 1, points: 10 },
  rock: { hp: 2, points: 20 },
  drone: { hp: 2, points: 30 },
  mine: { hp: Infinity, points: 0 },
}
const randomX = () => (Math.random() * 2 - 1) * LIMIT

function spawn(enemy, aimX) {
  const r = Math.random()
  const type = r < 0.3 ? 'crystal' : r < 0.6 ? 'rock' : r < 0.8 ? 'drone' : 'mine'
  const x = aimX !== undefined && Math.random() < 0.33 ? aimX : randomX()
  enemy.userData = { type, hp: TYPES[type].hp, x, phase: Math.random() * 6 }
  enemy.position.x = x
  enemy.rotation.set(0, 0, 0)
  enemy.children.forEach(child => (child.visible = child.name === type))
}

const Metal = ({ color, glow = 0.15 }) => (
  <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} flatShading />
)

function Enemy() {
  return (
    <>
      <mesh name="crystal">
        <octahedronGeometry args={[0.8, 0]} />
        <Metal color="#b45cff" glow={0.5} />
      </mesh>
      <mesh name="rock" scale={[1.1, 0.85, 1]}>
        <dodecahedronGeometry args={[0.85, 0]} />
        <Metal color="#8a7468" />
      </mesh>
      <group name="drone">
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.45, 1.4, 6]} />
          <Metal color="#3ddc84" glow={0.3} />
        </mesh>
        <mesh position={[0, 0, -0.3]}>
          <boxGeometry args={[1.8, 0.1, 0.5]} />
          <Metal color="#1f7a4d" />
        </mesh>
      </group>
      <group name="mine">
        <mesh>
          <icosahedronGeometry args={[0.6, 0]} />
          <Metal color="#3a3f52" />
        </mesh>
        {[[1.9, 0.14, 0.14], [0.14, 1.9, 0.14], [0.14, 0.14, 1.9]].map((size, i) => (
          <mesh key={i}>
            <boxGeometry args={size} />
            <meshBasicMaterial color="#ff2a3c" />
          </mesh>
        ))}
      </group>
    </>
  )
}

export default function Game({ running, target, scoreEl, firing, onHit, onCrash }) {
  const ship = useRef()
  const flames = useRef()
  const streaks = useRef()
  const enemies = useRef([])
  const shots = useRef([])
  const booms = useRef([])
  const state = useRef({ distance: 0, bonus: 0, velocity: 0, cooldown: 0, lives: 3, safe: 0, boom: 0, time: 0 })
  const camera = useThree(s => s.camera)
  const size = useThree(s => s.size)

  useEffect(() => {
    camera.fov = size.width < size.height ? 82 : 62
    camera.lookAt(0, 0.5, -6)
    camera.updateProjectionMatrix()
  }, [camera, size])

  useLayoutEffect(() => {
    enemies.current.forEach((enemy, i) => {
      spawn(enemy)
      enemy.position.z = -35 - i * GAP
    })
  }, [])

  // speed lines, drawn twice 80 units apart so they loop seamlessly
  const lines = useMemo(() => {
    const points = []
    for (let i = 0; i < 90; i++) {
      const x = (Math.random() - 0.5) * 36
      const y = Math.random() * 14 - 6
      const z = -Math.random() * 80
      points.push(x, y, z, x, y, z + 1.5)
    }
    return new Float32Array(points)
  }, [])

  const explode = position => {
    const boom = booms.current[state.current.boom++ % booms.current.length]
    boom.position.copy(position)
    boom.scale.setScalar(0.4)
    boom.visible = true
  }

  useFrame((_, delta) => {
    const s = state.current
    if (!running || s.lives <= 0) return
    const dt = Math.min(delta, 0.05)
    const step = Math.min(16 + s.distance * 0.025, 40) * dt
    s.distance += step
    s.time += dt
    s.safe -= dt

    const p = ship.current
    const dx = target.current - p.position.x
    const wanted = Math.sign(dx) * Math.min(MAX_SPEED, Math.sqrt(2 * MAX_ACCEL * Math.abs(dx)), Math.abs(dx) * 12)
    s.velocity += Math.max(-MAX_ACCEL * dt, Math.min(MAX_ACCEL * dt, wanted - s.velocity))
    p.position.x += s.velocity * dt
    p.rotation.z = -s.velocity * 0.04
    p.visible = s.safe <= 0 || Math.floor(s.safe * 12) % 2 === 0
    flames.current.scale.z = 1 + Math.random() * 0.8
    streaks.current.position.z = (s.distance * 1.5) % 80

    for (const boom of booms.current) {
      if (!boom.visible) continue
      boom.scale.addScalar(dt * 8)
      if (boom.scale.x > 2.6) boom.visible = false
    }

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
      const hit = enemies.current.find(e =>
        Math.abs(e.position.x - shot.position.x) < 0.95 &&
        z - e.position.z > -0.85 && z - travel - (e.position.z + step) < 0.85)
      shot.position.z = z - travel
      if (hit) {
        const data = hit.userData
        data.hp -= 1
        hit.scale.setScalar(1.35) // flinch
        if (data.hp <= 0) {
          s.bonus += TYPES[data.type].points
          explode(hit.position)
          hit.position.z -= COUNT * GAP
          spawn(hit)
        }
      }
      if (hit || shot.position.z < -60) shot.visible = false
    }

    for (const enemy of enemies.current) {
      const data = enemy.userData
      const before = enemy.position.z
      enemy.position.z += step
      enemy.scale.lerp({ x: 1, y: 1, z: 1 }, Math.min(1, dt * 10))
      if (data.type === 'drone') {
        const x = data.x + Math.sin(s.time * 2.5 + data.phase) * 1.6
        enemy.position.x = Math.max(-LIMIT, Math.min(LIMIT, x))
      } else {
        enemy.rotation.x += dt * 0.8
        enemy.rotation.y += dt
      }
      if (s.safe <= 0 && before < 0.9 && enemy.position.z > -0.9 && Math.abs(enemy.position.x - p.position.x) < 1) {
        explode(p.position)
        enemy.position.z -= COUNT * GAP
        spawn(enemy)
        s.lives -= 1
        s.safe = 1.5
        onHit(s.lives)
        if (s.lives <= 0) {
          onCrash(Math.floor(s.distance) + s.bonus)
          return
        }
      } else if (enemy.position.z > 8) {
        enemy.position.z -= COUNT * GAP
        spawn(enemy, p.position.x)
      }
    }
    if (scoreEl.current) scoreEl.current.textContent = Math.floor(s.distance) + s.bonus
  })

  return (
    <>
      <color attach="background" args={['#050314']} />
      <fog attach="fog" args={['#050314', 30, 80]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[-5, 6, 4]} intensity={2} />
      <pointLight position={[8, 2, -12]} color="#ff4fd8" intensity={120} />
      <Stars radius={90} depth={40} count={1200} factor={4} fade speed={0} />

      <group position={[-16, 9, -55]}>
        <mesh>
          <icosahedronGeometry args={[8, 2]} />
          <meshStandardMaterial color="#3b4cc0" flatShading fog={false} />
        </mesh>
        <mesh rotation={[1.3, 0.3, 0]}>
          <torusGeometry args={[12, 0.35, 3, 48]} />
          <meshBasicMaterial color="#8f7bff" fog={false} />
        </mesh>
      </group>

      <group ref={streaks}>
        {[0, -80].map(z => (
          <lineSegments key={z} position={[0, 0, z]}>
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" array={lines} count={lines.length / 3} itemSize={3} />
            </bufferGeometry>
            <lineBasicMaterial color="#7f9cff" transparent opacity={0.6} />
          </lineSegments>
        ))}
      </group>

      <group ref={ship}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1, 0.6]}>
          <coneGeometry args={[0.32, 1.7, 6]} />
          <Metal color="#dfe8ff" />
        </mesh>
        {[-1, 1].map(side => (
          <group key={side}>
            <mesh position={[side * 0.45, -0.02, 0.35]} rotation={[0, -side * 0.45, 0]}>
              <boxGeometry args={[0.8, 0.08, 0.35]} />
              <Metal color="#2d7dff" glow={0.3} />
            </mesh>
            <mesh position={[side * 0.8, 0, 0.35]}>
              <boxGeometry args={[0.08, 0.1, 0.8]} />
              <Metal color="#ff3d6e" glow={0.4} />
            </mesh>
          </group>
        ))}
        <group ref={flames} position={[0, 0, 0.85]}>
          {[-0.18, 0.18].map(x => (
            <mesh key={x} position={[x, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.11, 0.4, 6]} />
              <meshBasicMaterial color="#ffb13d" />
            </mesh>
          ))}
        </group>
      </group>

      {Array.from({ length: SHOTS }, (_, i) => (
        <mesh key={i} ref={el => (shots.current[i] = el)} visible={false}>
          <boxGeometry args={[0.12, 0.12, 1.4]} />
          <meshBasicMaterial color="#5ff7ff" />
        </mesh>
      ))}

      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} ref={el => (booms.current[i] = el)} visible={false}>
          <icosahedronGeometry args={[0.6, 0]} />
          <meshBasicMaterial color="#ffd23f" wireframe />
        </mesh>
      ))}

      {Array.from({ length: COUNT }, (_, i) => (
        <group key={i} ref={el => (enemies.current[i] = el)}>
          <Enemy />
        </group>
      ))}
    </>
  )
}
