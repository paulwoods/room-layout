import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { version } from '../package.json'
import './style.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <header className="bar"><span className="wordmark">Room Layout</span></header>
    <App />
    <footer className="footer">
      <span>Room Layout</span>
      <span>Supported by Paul Woods · <a href="https://github.com/paulwoods/room-layout">GitHub</a></span>
      <span>v{version}</span>
    </footer>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js')
