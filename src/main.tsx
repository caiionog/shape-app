import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './index.css'
import App from './App.tsx'
import { iniciarNuvem } from './lib/nuvem'

// Liga os ganchos da sincronização e retoma a sessão da nuvem, se houver
void iniciarNuvem()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
