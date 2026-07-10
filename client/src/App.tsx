import { useEffect, useState } from 'react'
import './App.css'

function App() {
  const [healthStatus, setHealthStatus] = useState('Checking API...')

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed with status ${res.status}`)
        return res.json()
      })
      .then((data) => setHealthStatus(`API status: ${data.status}`))
      .catch(() => setHealthStatus('API unreachable'))
  }, [])

  return (
    <section id="center">
      <h1>Welcome to Helpdesk</h1>
      <p>{healthStatus}</p>
    </section>
  )
}

export default App
