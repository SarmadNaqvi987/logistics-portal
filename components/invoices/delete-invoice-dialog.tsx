"use client"

import { useState } from "react"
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

  const handleDelete = async () => {
    if (!invoice) return

    setIsDeleting(true)
    setError(null)

    try {
      // Step 1: Delete status history records related to the invoice's orders
      const companyId = invoice.company_id ?? user?.company_id ?? null

      let ordersQuery = supabase.from("orders").select("id").eq("invoice_id", invoice.id)
      if (companyId) {
        ordersQuery = ordersQuery.eq("company_id", companyId)
      }

      const { data: orders, error: ordersError } = await ordersQuery

      if (ordersError) throw ordersError

      if (orders && orders.length > 0) {
        const orderIds = orders.map((order) => order.id)

        // Delete status history
        let statusDelete = supabase.from("status_history").delete().in("order_id", orderIds)
        if (companyId) {
          statusDelete = statusDelete.eq("company_id", companyId)
        }

        const { error: statusHistoryError } = await statusDelete

        if (statusHistoryError) throw statusHistoryError

        // Delete order items
        let itemsDelete = supabase.from("order_items").delete().in("order_id", orderIds)
        if (companyId) {
          itemsDelete = itemsDelete.eq("company_id", companyId)
        }

        const { error: orderItemsError } = await itemsDelete

        if (orderItemsError) throw orderItemsError

        // Delete orders
        let ordersDelete = supabase.from("orders").delete().eq("invoice_id", invoice.id)
        if (companyId) {
          ordersDelete = ordersDelete.eq("company_id", companyId)
        }

        const { error: deleteOrdersError } = await ordersDelete

        if (deleteOrdersError) throw deleteOrdersError
      }

      // Finally, delete the invoice
      let invoiceDelete = supabase.from("invoices").delete().eq("id", invoice.id)
      if (companyId) {
        invoiceDelete = invoiceDelete.eq("company_id", companyId)
      }

      const { error: deleteInvoiceError } = await invoiceDelete

      if (deleteInvoiceError) throw deleteInvoiceError

      // Call the callback to refresh the invoices list
      onInvoiceDeleted()
      toast.success("Invoice deleted")
      onClose()
    } catch (err: any) {
      console.error("Error deleting invoice:", err)
      setError(err.message || "Failed to delete invoice. Please try again.")
    } finally {
      setIsDeleting(false)
    }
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
          ? This action will permanently delete the invoice and all related data including:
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
