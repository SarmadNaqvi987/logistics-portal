"use client"

import type React from "react"
import { useState, useEffect } from "react"
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Grid,
  IconButton,
  Alert,
  CircularProgress,
  Typography,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Divider,
} from "@mui/material"
import { Close as CloseIcon, Payment as PaymentIcon, History as HistoryIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Invoice } from "@/types"
import { useAuth } from "@/components/auth-provider"
import { formatCurrency, formatDate } from "@/lib/utils"

interface PaymentHistory {
  id: string
  invoice_id: string
  payment_amount: number
  cheque_number?: string
  cheque_date?: string
  payment_date: string
  created_by: string
  created_at: string
  user_name?: string
}

interface PartialPaymentDialogProps {
  open: boolean
  onClose: () => void
  invoice: Invoice
  onInvoiceUpdated: () => void
}

export default function PartialPaymentDialog({ open, onClose, invoice, onInvoiceUpdated }: PartialPaymentDialogProps) {
  const { user } = useAuth()
  const [formData, setFormData] = useState({
    payment_amount: 0,
    cheque_number: "",
    cheque_date: "",
  })
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistory[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const remainingAmount = invoice.total_amount - invoice.total_paid
  const newTotalPaid = invoice.total_paid + formData.payment_amount
  const newRemainingAmount = invoice.total_amount - newTotalPaid

  useEffect(() => {
    if (open) {
      fetchPaymentHistory()
    }
  }, [open, invoice.id])

  const fetchPaymentHistory = async () => {
    setLoadingHistory(true)
    try {
      const companyId = invoice.company_id ?? user?.company_id ?? null
      let historyQuery = supabase
        .from("payment_history")
        .select(`
          *,
          users!payment_history_created_by_fkey(name)
        `)
        .eq("invoice_id", invoice.id)
        .order("created_at", { ascending: false })

      if (companyId) {
        historyQuery = historyQuery.eq("company_id", companyId)
      }

      const { data, error } = await historyQuery

      if (error) throw error

      const historyWithUserNames = data.map((payment: any) => ({
        ...payment,
        user_name: payment.users?.name || "Unknown User",
      }))

      setPaymentHistory(historyWithUserNames)
    } catch (error: any) {
      console.error("Error fetching payment history:", error)
    } finally {
      setLoadingHistory(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData({
      ...formData,
      [name]: name === "payment_amount" ? Number.parseFloat(value) || 0 : value,
    })
  }

  const handleSubmit = async () => {
    if (formData.payment_amount <= 0) {
      setError("Payment amount must be greater than 0")
      return
    }

    if (formData.payment_amount > remainingAmount) {
      setError("Payment amount cannot exceed remaining amount")
      return
    }

    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      const newTotalPaid = invoice.total_paid + formData.payment_amount
      let newStatus = invoice.status

      // Determine new status based on payment
      if (newTotalPaid >= invoice.total_amount) {
        newStatus = "Paid"
      } else if (newTotalPaid > 0) {
        newStatus = "Partial"
      } else {
        newStatus = "Pending"
      }

      // Update invoice
      let updateQuery = supabase
        .from("invoices")
        .update({
          total_paid: newTotalPaid,
          status: newStatus,
        })
        .eq("id", invoice.id)

      const companyId = invoice.company_id ?? user?.company_id ?? null
      if (companyId) {
        updateQuery = updateQuery.eq("company_id", companyId)
      }

      const { error: updateError } = await updateQuery

      if (updateError) throw updateError

      // Add payment history record
      const { error: historyError } = await supabase.from("payment_history").insert({
        invoice_id: invoice.id,
        payment_amount: formData.payment_amount,
        cheque_number: formData.cheque_number || null,
        cheque_date: formData.cheque_date || null,
        payment_date: new Date().toISOString(),
        created_by: user?.id,
        company_id: companyId,
      })

      if (historyError) throw historyError

      setSuccess(true)
      setFormData({ payment_amount: 0, cheque_number: "", cheque_date: "" })
      fetchPaymentHistory()

      setTimeout(() => {
        onInvoiceUpdated()
        onClose()
      }, 2000)
    } catch (error: any) {
      console.error("Error processing payment:", error)
      setError(error.message || "Failed to process payment")
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Paid":
        return "success"
      case "Partial":
        return "warning"
      case "Pending":
        return "error"
      case "Overdue":
        return "error"
      default:
        return "default"
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1}>
          <PaymentIcon />
          Partial Payment - {invoice.invoice_number}
        </Box>
        <IconButton aria-label="close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            Payment processed successfully!
          </Alert>
        )}

        {/* Invoice Summary */}
        <Paper sx={{ p: 2, mb: 3, bgcolor: "grey.50" }}>
          <Grid container spacing={2}>
            <Grid size={{xs:12,sm:3}}>
              <Typography variant="body2" color="textSecondary">
                Total Amount
              </Typography>
              <Typography variant="h6" color="primary">
                {formatCurrency(invoice.total_amount)}
              </Typography>
            </Grid>
            <Grid size={{xs:12,sm:3}}>
              <Typography variant="body2" color="textSecondary">
                Paid Amount
              </Typography>
              <Typography variant="h6" color="success.main">
                {formatCurrency(invoice.total_paid)}
              </Typography>
            </Grid>
            <Grid size={{xs:12,sm:3}}>
              <Typography variant="body2" color="textSecondary">
                Remaining Amount
              </Typography>
              <Typography variant="h6" color="error.main">
                {formatCurrency(remainingAmount)}
              </Typography>
            </Grid>
            <Grid size={{xs:12,sm:3}}>
              <Typography variant="body2" color="textSecondary">
                Status
              </Typography>
              <Chip label={invoice.status} color={getStatusColor(invoice.status) as any} size="small" />
            </Grid>
          </Grid>
        </Paper>

        {/* Payment Form */}
        <Typography variant="h6" gutterBottom>
          Add New Payment
        </Typography>
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{xs:12,sm:4}}>
            <TextField
              name="payment_amount"
              label="Payment Amount"
              type="number"
              value={formData.payment_amount}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
              InputProps={{ inputProps: { min: 0, max: remainingAmount, step: 0.01 } }}
              helperText={`Max: ${formatCurrency(remainingAmount)}`}
            />
          </Grid>
          <Grid size={{xs:12,sm:4}}>
            <TextField
              name="cheque_number"
              label="Cheque Number (Optional)"
              value={formData.cheque_number}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
            />
          </Grid>
          <Grid size={{xs:12,sm:4}}>
            <TextField
              name="cheque_date"
              label="Cheque Date (Optional)"
              type="date"
              value={formData.cheque_date}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
              InputLabelProps={{
                shrink: true,
              }}
            />
          </Grid>
        </Grid>

        {/* Payment Preview */}
        {formData.payment_amount > 0 && (
          <Paper sx={{ p: 2, mb: 3, bgcolor: "primary.50", border: "1px solid", borderColor: "primary.200" }}>
            <Typography variant="subtitle2" gutterBottom>
              Payment Preview
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{xs:6}} >
                <Typography variant="body2">New Total Paid:</Typography>
                <Typography variant="h6" color="success.main">
                  {formatCurrency(newTotalPaid)}
                </Typography>
              </Grid>
              <Grid  size={{xs:6}}>
                <Typography variant="body2">New Remaining:</Typography>
                <Typography variant="h6" color={newRemainingAmount > 0 ? "error.main" : "success.main"}>
                  {formatCurrency(newRemainingAmount)}
                </Typography>
              </Grid>
            </Grid>
          </Paper>
        )}

        <Divider sx={{ my: 3 }} />

        {/* Payment History */}
        <Box display="flex" alignItems="center" gap={1} mb={2}>
          <HistoryIcon />
          <Typography variant="h6">Payment History</Typography>
        </Box>

        {loadingHistory ? (
          <Box display="flex" justifyContent="center" p={2}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer component={Paper} sx={{ maxHeight: 300 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Cheque Details</TableCell>
                  <TableCell>Added By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paymentHistory.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      No payment history found
                    </TableCell>
                  </TableRow>
                ) : (
                  paymentHistory.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>{formatDate(payment.payment_date)}</TableCell>
                      <TableCell>
                        <Typography variant="body2" color="success.main" fontWeight="bold">
                          {formatCurrency(payment.payment_amount)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {payment.cheque_number ? (
                          <Box>
                            <Typography variant="body2">#{payment.cheque_number}</Typography>
                            {payment.cheque_date && (
                              <Typography variant="caption" color="textSecondary">
                                {formatDate(payment.cheque_date)}
                              </Typography>
                            )}
                          </Box>
                        ) : (
                          <Typography variant="body2" color="textSecondary">
                            No cheque
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{payment.user_name}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          color="primary"
          variant="contained"
          disabled={loading || formData.payment_amount <= 0}
          startIcon={loading ? <CircularProgress size={20} /> : <PaymentIcon />}
        >
          {loading ? "Processing..." : `Add Payment ${formatCurrency(formData.payment_amount)}`}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
