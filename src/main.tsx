import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import './palette.css'
import { TranslationProvider } from './i18n/TranslationProvider'
import { HelmetProvider } from 'react-helmet-async'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HelmetProvider>
      <TranslationProvider>
        <App />
      </TranslationProvider>
    </HelmetProvider>
  </React.StrictMode>
)
