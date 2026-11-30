import { createRoot } from 'react-dom/client'
import '@fontsource/bagel-fat-one'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/pixelify-sans'
import './styles/global.css'
import App from './App'

createRoot(document.getElementById('root')!).render(<App />)
