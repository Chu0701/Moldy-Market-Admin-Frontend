import { QueryClientProvider } from '@tanstack/react-query'
import { I18nextProvider } from 'react-i18next'
import { ToastProvider } from '@/components/feedback/ToastProvider'
import { ConfirmProvider } from '@/components/confirmation/ConfirmProvider'

import { queryClient } from '@/app/providers/queryClient'
import i18n from '@/i18n'

/** @param {{ children: import('react').ReactNode }} props */
export function AppProviders({ children }) {
  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </ToastProvider>
      </QueryClientProvider>
    </I18nextProvider>
  )
}
