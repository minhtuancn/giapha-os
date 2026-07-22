import { useState } from 'react'
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  return (
    <div style={{ textAlign: 'center', padding: '2rem' }}>
      <h1>Gia Pha OS Zalo Mini App</h1>
      <p>Version 2.0.0 - Vite + React</p>
      
      <button
        type="button"
        style={{ marginTop: '1rem', padding: '0.5rem 1rem' }}
        onClick={() => setCount((count) => count + 1)}
      >
        Count is {count}
      </button>
    </div>
  )
}

export default App
