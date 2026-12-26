import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App'
import './index.css'
// After index.css: skins must win over the utility classes.
import './skins.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
