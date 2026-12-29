import { useEffect } from 'react'
import { toast, Toaster } from 'sonner'
import { router, usePage } from '@inertiajs/react'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { install, useInstall } from '~/lib/install'

const installId = 'bible-install'
let installDismissed = false
try {
  installDismissed = sessionStorage.getItem(installId) === 'dismissed'
} catch {
  // Session storage is optional.
}

function dismissInstall() {
  installDismissed = true
  try {
    sessionStorage.setItem(installId, 'dismissed')
  } catch {
    // Keep the choice across in-app navigation even when storage is blocked.
  }
}

export default function FlashToasts() {
  const { flash, component } = usePage()
  const mode = useInstall()
  const showInstall = typeof mode !== 'string' && component !== 'downloads'

  useEffect(() => {
    if (!showInstall) {
      toast.dismiss(installId)
      return
    }
    if (installDismissed) return
    toast('Install Bible?', {
      id: installId,
      className: 'install-toast',
      duration: Infinity,
      icon: <img src="/icons/bible-192.png" width="36" height="36" alt="" />,
      classNames: {
        cancelButton: 'btn btn--sm btn--ghost',
        actionButton: 'btn btn--sm btn--primary',
      },
      cancel: { label: 'Not now', onClick: dismissInstall },
      action: { label: 'Install', onClick: install },
      onDismiss: dismissInstall,
    })
  }, [showInstall])

  useEffect(() => {
    return router.on('start', () => toast.dismiss('flash'))
  }, [])

  useEffect(() => {
    if (flash.error) toast.error(flash.error, { id: 'flash' })
    if (flash.success) toast.success(flash.success, { id: 'flash' })
  }, [flash])

  return (
    <Toaster
      position="top-center"
      toastOptions={{ unstyled: true }}
      icons={{
        success: <CircleCheck size={18} strokeWidth={1.8} />,
        error: <CircleAlert size={18} strokeWidth={1.8} />,
      }}
    />
  )
}
