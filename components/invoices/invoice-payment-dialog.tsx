"use client"

import type React from "react"

import { useState } from "react"
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  IconButton,
  Alert,
  CircularProgress,
  Typography,
} from "@mui/material"
import { Close as CloseIcon, Payment as PaymentIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Invoice } from "@/types"
import { useAuth } from "@/components/auth-provider"

interface InvoicePaymentDialogProps {
  open: boolean
  onClose: () => void
  invoice: Invoice
  onInvoiceUpdated: () => void
}

export default function InvoicePaymentDialog({ open, onClose, invoice, onInvoiceUpdated }: InvoicePaymentDialogProps) {
  const { user } = useAuth()
  const [formData, setFormData] = useState({
    cheque_number: invoice.cheque_number || "",
    cheque_date: invoice.cheque_date ? new Date(invoice.cheque_date).toISOString().split("T")[0] : "",
    status: invoice.status,
    total_paid: invoice.total_paid,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData({
      ...formData,
      [name]: value,
    })
  }

  const handleSelectChange = (e: any) => {
    const { name, value } = e.target
    setFormData({
      ...formData,
      [name]: value,
    })

    // If status is changed to "Paid", update total_paid to match total_amount
    if (name === "status" && value === "Paid") {
      setFormData((prev) => ({
        ...prev,
        total_paid: invoice.total_amount,
      }))
    }
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      console.log("Form Data:", formData)
      const { error: updateError } = await supabase
        .from("invoices")
        .update({
          cheque_number: formData.cheque_number || null,
          cheque_date: formData.cheque_date || null,
          status: formData.status,
          total_paid: formData.total_paid,
        })
        .eq("id", invoice.id)

        console.log("Update Error:", updateError)
      if (updateError) throw updateError

      setSuccess(true)
      window.location.reload() 
      // setTimeout(() => {
      //   onInvoiceUpdated()
      //   onClose()
      // }, 1500)
    } catch (error: any) {
      console.error("Error updating invoice payment:", error)
      setError(error.message || "Failed to update invoice payment")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        Update Payment Details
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
            Payment details updated successfully!
          </Alert>
        )}

        <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>
          Invoice: {invoice.invoice_number}
        </Typography>

        <Grid container spacing={2} sx={{ mt: 1 }}>
          <Grid size={{xs:12,sm:6}} >
            <TextField
              name="cheque_number"
              label="Cheque Number"
              value={formData.cheque_number}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
            />
          </Grid>
          <Grid size={{xs:12,sm:6}}>
            <TextField
              name="cheque_date"
              label="Cheque Date"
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
          <Grid size={{xs:12,sm:6}}>
            <FormControl fullWidth margin="normal">
              <InputLabel>Payment Status</InputLabel>
              <Select name="status" value={formData.status} label="Payment Status" onChange={handleSelectChange}>
                <MenuItem value="Pending">Pending</MenuItem>
                <MenuItem value="Partial">Partial</MenuItem>
                <MenuItem value="Paid">Paid</MenuItem>
                <MenuItem value="Overdue">Overdue</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{xs:12,sm:6}}>
            <TextField
              name="total_paid"
              label="Total Paid Amount"
              type="number"
              value={formData.total_paid}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
              InputProps={{ inputProps: { min: 0, step: 0.01 } }}
            />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          color="primary"
          variant="contained"
          disabled={loading}
          startIcon={loading ? <CircularProgress size={20} /> : <PaymentIcon />}
        >
          {loading ? "Saving..." : "Update Payment"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
