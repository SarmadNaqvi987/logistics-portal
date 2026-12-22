"use client"

import { useEffect, useState, useTransition } from "react"
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Paper,
  CircularProgress,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material"
import { Restore as RestoreIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import { toast } from "react-hot-toast"
import { tableActionsCellSx, tableActionsHeaderSx, tableScrollContainerSx } from "@/lib/table-actions"
import { restoreInvoiceAction } from "@/app/app/actions/invoices"

interface ArchivedInvoicesDialogProps {
  open: boolean
  onClose: () => void
  onRestored?: () => void
}

type ArchiveInvoiceRecord = {
  id: string
  invoice_number: string
  company_id: string | null
  total_amount: number
  total_paid: number
  status: string
  created_at: string | null
  archived_at: string
}

export default function ArchivedInvoicesDialog({ open, onClose, onRestored }: ArchivedInvoicesDialogProps) {
  const [invoices, setInvoices] = useState<ArchiveInvoiceRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (!open) return
    setLoading(true)
    supabase
      .from("archive_invoices")
      .select("*")
      .order("archived_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          toast.error("Failed to load archived invoices")
          console.error(error)
          setInvoices([])
        } else {
          setInvoices((data as ArchiveInvoiceRecord[]) ?? [])
        }
      })
      .finally(() => setLoading(false))
  }, [open])

  const handleRestore = (archiveId: string) => {
    startTransition(async () => {
      try {
        await restoreInvoiceAction(archiveId)
        toast.success("Invoice restored")
        onRestored?.()
      } catch (error: any) {
        console.error(error)
        toast.error(error.message || "Failed to restore invoice")
      }
    })
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Archived Invoices</DialogTitle>
      <DialogContent>
        <DialogContentText>
          Archived invoices remain here for 30 days. Restoring moves them back to the main table.
        </DialogContentText>
        <TableContainer component={Paper} sx={{ mt: 2, mb: 1, maxHeight: 360, ...tableScrollContainerSx }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                <TableCell>Invoice</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Total</TableCell>
                <TableCell>Archived At</TableCell>
                <TableCell align="right" sx={tableActionsHeaderSx}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    <CircularProgress size={20} />
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell>{invoice.invoice_number}</TableCell>
                    <TableCell>{invoice.status}</TableCell>
                    <TableCell>{invoice.total_amount}</TableCell>
                    <TableCell>{new Date(invoice.archived_at).toLocaleString()}</TableCell>
                    <TableCell align="right" sx={tableActionsCellSx}>
                      <Tooltip title="Restore invoice">
                        <span>
                          <IconButton
                            size="small"
                            onClick={() => handleRestore(invoice.id)}
                            disabled={isPending}
                          >
                            <RestoreIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              )}
              {!loading && invoices.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    No archived invoices
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  )
}
