import { useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import Game, { LIMIT } from './Game.jsx'

const readBest = () => { try { return Number(localStorage.getItem('best')) || 0 } catch { return 0 } }
const hearts = { position: 'absolute', left: 16, top: 'calc(env(safe-area-inset-top) + 76px)', fontSize: 28, color: '#ff3d6e', pointerEvents: 'none' }

export default function App() {
  const [phase, setPhase] = useState('start') // start | playing | over
  const [run, setRun] = useState(0)
  const [lives, setLives] = useState(3)
  const [best, setBest] = useState(readBest)
  const [score, setScore] = useState(0)
  const [dpr, setDpr] = useState(1.5)
  const scoreEl = useRef(null)
  const target = useRef(0)
  const drag = useRef(null) // the one finger that steers
  const firing = useRef(false)

  const start = () => {
    target.current = 0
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
    drag.current = { id: e.pointerId, x: e.clientX }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = e => {
    const d = drag.current
    if (phase !== 'playing' || d?.id !== e.pointerId) return
    const dx = (e.clientX - d.x) / e.currentTarget.clientWidth
    d.x = e.clientX
    target.current = Math.max(-LIMIT, Math.min(LIMIT, target.current + dx * LIMIT * 3))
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
          <p>{phase === 'start' ? 'Drag to steer, hold Fire to shoot. Red spiked mines can’t be destroyed.' : `Best ${best}`}</p>
          <button onClick={start}>{phase === 'start' ? 'Launch' : 'Restart'}</button>
        </section>
      )}
    </main>
  )
}
