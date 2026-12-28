import { useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import Game, { LIMIT, Y_MIN, Y_MAX } from './Game.jsx'

const readBest = () => { try { return Number(localStorage.getItem('best')) || 0 } catch { return 0 } }
const hearts = { position: 'absolute', left: 16, top: 'calc(env(safe-area-inset-top) + 76px)', fontSize: 28, color: '#ff3d6e', pointerEvents: 'none' }
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))

export default function App() {
  const [phase, setPhase] = useState('start') // start | playing | over
  const [run, setRun] = useState(0)
  const [lives, setLives] = useState(3)
  const [best, setBest] = useState(readBest)
  const [score, setScore] = useState(0)
  const [dpr, setDpr] = useState(1.5)
  const scoreEl = useRef(null)
  const target = useRef({ x: 0, y: 0 })
  const drag = useRef(null) // the one finger that steers
  const firing = useRef(false)

  const start = () => {
    target.current = { x: 0, y: 0 }
    drag.current = null
    firing.current = false
    setLives(3)
    setRun(r => r + 1)
    setPhase('playing')
  }
  const end = final => {
    setScore(final)
    setPhase('over')
    if (final > best) {
      setBest(final)
      try { localStorage.setItem('best', final) } catch {}
    }
  }
  const down = e => {
    if (phase !== 'playing' || drag.current) return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = e => {
    const d = drag.current
    if (phase !== 'playing' || d?.id !== e.pointerId) return
    const scale = (LIMIT * 3) / e.currentTarget.clientWidth
    const t = target.current
    t.x = clamp(t.x + (e.clientX - d.x) * scale, -LIMIT, LIMIT)
    t.y = clamp(t.y - (e.clientY - d.y) * scale, Y_MIN, Y_MAX) // finger up = fly up
    d.x = e.clientX
    d.y = e.clientY
  }
  const up = e => { if (drag.current?.id === e.pointerId) drag.current = null }
  const fire = on => e => {
    e.stopPropagation()
    firing.current = on
  }

  return (
    <main onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <Canvas dpr={dpr} camera={{ position: [0, 3.2, 6.5], fov: 68 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <Game key={run} running={phase === 'playing'} target={target} scoreEl={scoreEl} firing={firing} onHit={setLives} onCrash={end} />
      </Canvas>

      {phase === 'playing' && (
        <>
          <div className="score" ref={scoreEl}>0</div>
          <div style={hearts} aria-label={`${lives} lives`}>{'♥'.repeat(lives)}{'♡'.repeat(3 - lives)}</div>
          <button className="fire" onPointerDown={fire(true)} onPointerUp={fire(false)} onPointerCancel={fire(false)} onPointerLeave={fire(false)} onContextMenu={e => e.preventDefault()}>Fire</button>
        </>
      )}

      {phase !== 'playing' && (
        <section className="menu">
          <h1>{phase === 'start' ? 'Void Raider' : 'Ship lost'}</h1>
          {phase === 'over' && <p className="final">{score}</p>}
          <p>{phase === 'start' ? 'Drag any direction to fly, hold Fire to shoot. Red spiked mines can’t be destroyed.' : `Best ${best}`}</p>
          <button onClick={start}>{phase === 'start' ? 'Launch' : 'Restart'}</button>
        </section>
      )}
    </main>
  )
}
