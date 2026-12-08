import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { PlatformVoucherForm } from '@/features/vouchers/components/PlatformVoucherForm'
import { renderWithProviders } from '@/test/testUtils'

it('keeps the draft after Escape dismisses the confirmation, then discards it explicitly', async () => {
  const user = userEvent.setup()
  const onCancel = vi.fn()
  renderWithProviders(<PlatformVoucherForm onCancel={onCancel} />)
  const code = screen.getByRole('textbox', { name: /mã voucher/i })
  await user.type(code, 'QA-DRAFT')
  await user.keyboard('{Escape}')
  const dialog = within(await screen.findByRole('alertdialog', { name: 'Bỏ bản nháp voucher?' }))
  expect(dialog.getByText('QA-DRAFT')).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Tiếp tục nhập' })).toHaveFocus()
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  expect(code).toHaveValue('QA-DRAFT')
  expect(onCancel).not.toHaveBeenCalled()
  await user.keyboard('{Escape}')
  await user.click((await screen.findByRole('alertdialog')).querySelector('button[type="submit"]'))
  expect(onCancel).toHaveBeenCalledOnce()
})
