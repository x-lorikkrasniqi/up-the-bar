import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/base.css'
import { App } from './App'
import { catchInstallQuestion } from './install'

// A test date for development. The build drops this line and the file.
if (import.meta.env.DEV) (await import('../dev/testDate')).startTestDate()

catchInstallQuestion()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
