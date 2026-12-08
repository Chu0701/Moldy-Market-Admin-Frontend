import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { ConfirmProvider } from '@/components/confirmation/ConfirmProvider'
import { useConfirm } from '@/components/confirmation/confirmContext'
import '@/i18n'

function Harness({ action, resolved }) {
  const { confirm } = useConfirm()
  return (
    <button
      type="button"
      onClick={() =>
        void confirm({
          title: 'Thu hồi quyền nhân viên?',
          description: 'Nhân viên sẽ mất quyền truy cập.',
          targetLabel: 'Nhân viên A',
          confirmText: 'Thu hồi quyền',
          cancelText: 'Hủy',
          severity: 'danger',
          requireTypedText: 'Nhân viên A',
          requireReason: { label: 'Lý do', minLength: 3 },
          onConfirm: action,
          getErrorMessage: () => 'Máy chủ từ chối.',
        }).then(resolved)
      }
    >
      Mở xác nhận
    </button>
  )
}

it('blocks until the inputs match, preserves the reason on API failure and restores focus on success', async () => {
  const action = vi
    .fn()
    .mockRejectedValueOnce(new Error('API error'))
    .mockResolvedValueOnce(undefined)
  const resolved = vi.fn()
  const user = userEvent.setup()
  render(
    <ConfirmProvider>
      <Harness action={action} resolved={resolved} />
    </ConfirmProvider>,
  )
  const trigger = screen.getByRole('button', { name: 'Mở xác nhận' })
  await user.click(trigger)
  const dialog = within(screen.getByRole('alertdialog', { name: 'Thu hồi quyền nhân viên?' }))
  expect(dialog.getByRole('button', { name: 'Hủy' })).toHaveFocus()
  const accept = dialog.getByRole('button', { name: 'Thu hồi quyền' })
  expect(accept).toBeDisabled()
  await user.type(dialog.getByLabelText('Lý do'), '  Quyền đã thay đổi  ')
  await user.type(dialog.getByLabelText(/Nhân viên A/), 'Nhân viên A')
  await user.click(accept)
  expect(await dialog.findByRole('alert')).toHaveTextContent('Máy chủ từ chối.')
  expect(dialog.getByLabelText('Lý do')).toHaveValue('  Quyền đã thay đổi  ')
  await user.click(accept)
  expect(action).toHaveBeenCalledTimes(2)
  expect(action).toHaveBeenLastCalledWith({ reason: 'Quyền đã thay đổi' })
  expect(resolved).toHaveBeenCalledWith({ reason: 'Quyền đã thay đổi' })
  await waitFor(() => expect(trigger).toHaveFocus())
})
