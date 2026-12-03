import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import GoogleProvider from './components/auth/GoogleProvider.jsx'
import './index.css'
import App from './App.jsx'
import { ToastProvider } from './components/ui/Toast.jsx'
import { SearchProvider } from './context/SearchContext.jsx'
import { MotionConfig } from 'motion/react'

const root = createRoot(document.getElementById('root'))
// This import is removed entirely from production builds.
if (import.meta.env.DEV && window.location.pathname === '/__design') {
  import('./dev/FoundationGallery.jsx').then(({ default: Gallery }) => {
    root.render(<StrictMode><MotionConfig reducedMotion="user"><ToastProvider><Gallery /></ToastProvider></MotionConfig></StrictMode>)
  })
} else root.render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
    <GoogleProvider>
      <SearchProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </SearchProvider>
    </GoogleProvider>
    </MotionConfig>
  </StrictMode>,
)
