import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '@/i18n'
import { restoreAdminSession } from '@/features/auth/adminSession'
import App from './App.jsx'

void restoreAdminSession().finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
