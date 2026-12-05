'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export function DeleteConfirmDialog({
  open,
  title,
  description,
  pending,
  onClose,
  onConfirm,
}: {
  open: boolean
  title: string
  description?: string
  pending?: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const [input, setInput] = useState('')
  const confirmed = input === 'DELETE'

  useEffect(() => { if (open) setInput('') }, [open])

  function handleOpenChange(o: boolean) {
    if (!o) onClose()
  }

  function handleConfirm() {
    if (!confirmed) return
    onConfirm()
    setInput('')
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Type <strong className="font-mono text-foreground">DELETE</strong> to confirm.
          </p>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleConfirm()}
            placeholder="DELETE"
            autoFocus
            className="min-h-11 w-full rounded-md border border-input bg-background px-3 font-mono text-sm outline-none focus:border-destructive"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="destructive" disabled={!confirmed || pending} onClick={handleConfirm}>
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
