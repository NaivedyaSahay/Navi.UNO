import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Note: StrictMode is intentionally omitted — it causes useEffect to run twice
// in development, which creates duplicate socket.io event listeners.
createRoot(document.getElementById('root')).render(<App />)
