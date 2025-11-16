"use client"

import { useState, useTransition } from "react"
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  Typography,
  Box,
  CircularProgress,
  Alert,
} from "@mui/material"
import { supabase } from "@/lib/supabase"
import type { Invoice } from "@/types"
import { useAuth } from "@/components/auth-provider"
import { toast } from "react-hot-toast"
import { archiveInvoiceAction } from "@/app/app/actions/invoices"

interface DeleteInvoiceDialogProps {
  open: boolean
  onClose: () => void
  invoice: Invoice | null
  onInvoiceDeleted: () => void
}

export default function DeleteInvoiceDialog({ open, onClose, invoice, onInvoiceDeleted }: DeleteInvoiceDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { user } = useAuth()

  const [isPending, startTransition] = useTransition()

  const handleDelete = () => {
    if (!invoice) return

    setError(null)
    startTransition(async () => {
      try {
        await archiveInvoiceAction(invoice.id)
        toast.success("Invoice moved to archive (retained for 30 days)")
        onInvoiceDeleted()
        onClose()
      } catch (err: any) {
        console.error("Error archiving invoice:", err)
        setError(err.message || "Failed to archive invoice. Please try again.")
      }
    })
  }

  return (
    <Dialog open={open} onClose={!isDeleting ? onClose : undefined} maxWidth="sm" fullWidth>
      <DialogTitle>Delete Invoice</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <DialogContentText>
          Are you sure you want to delete invoice{" "}
        <Typography component="span" fontWeight="bold">
            {invoice?.invoice_number}
          </Typography>
          ? This action will move the invoice and related data into the archive for 30 days; you can restore it later from the archive dialog. After 30 days it will be purged permanently.
        </DialogContentText>
        <Box component="ul" sx={{ mt: 2 }}>
          <Typography component="li">All orders associated with this invoice</Typography>
          <Typography component="li">All order items</Typography>
          <Typography component="li">All status history records</Typography>
          <Typography component="li">Payment information</Typography>
        </Box>
        <Typography color="error" sx={{ mt: 2, fontWeight: "bold" }}>
          This action cannot be undone.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={isDeleting}>
          Cancel
        </Button>
        <Button
          onClick={handleDelete}
          color="error"
          variant="contained"
          disabled={isDeleting}
          startIcon={isDeleting ? <CircularProgress size={20} color="inherit" /> : null}
        >
          {isDeleting ? "Deleting..." : "Delete Invoice"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
