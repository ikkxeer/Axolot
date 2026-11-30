import { createRoot } from 'react-dom/client'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@fontsource-variable/pixelify-sans'
import './styles/global.css'
import App from './App'

createRoot(document.getElementById('root')!).render(<App />)
