import { useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import Game, { LIMIT } from './Game.jsx'

const readBest = () => { try { return Number(localStorage.getItem('best')) || 0 } catch { return 0 } }

export default function App() {
  const [phase, setPhase] = useState('start') // start | playing | over
  const [run, setRun] = useState(0)
  const [best, setBest] = useState(readBest)
  const [score, setScore] = useState(0)
  const [dpr, setDpr] = useState(1.5)
  const scoreEl = useRef(null)
  const target = useRef(0)
  const lastX = useRef(null)

  const start = () => {
    target.current = 0
    lastX.current = null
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
    if (phase !== 'playing') return
    lastX.current = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = e => {
    if (phase !== 'playing' || lastX.current === null) return
    const dx = (e.clientX - lastX.current) / e.currentTarget.clientWidth
    lastX.current = e.clientX
    target.current = Math.max(-LIMIT, Math.min(LIMIT, target.current + dx * LIMIT * 3))
  }
  const up = () => { lastX.current = null }

  return (
    <main onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <Canvas dpr={dpr} camera={{ position: [0, 3.2, 6.5], fov: 68 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <Game key={run} running={phase === 'playing'} target={target} scoreEl={scoreEl} onCrash={end} />
      </Canvas>

      {phase === 'playing' && <div className="score" ref={scoreEl}>0</div>}

      {phase !== 'playing' && (
        <section className="menu">
          <h1>{phase === 'start' ? 'Neon Dodge' : 'Crashed'}</h1>
          {phase === 'over' && <p className="final">{score}</p>}
          <p>{phase === 'start' ? 'Drag left or right to steer around the blocks.' : `Best ${best}`}</p>
          <button onClick={start}>{phase === 'start' ? 'Start run' : 'Restart'}</button>
        </section>
      )}
    </main>
  )
}
