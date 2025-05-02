"use client"

import { useState } from "react"
import {
  Box,
  Paper,
  Typography,
  Grid,
  Divider,
  Chip,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  type SelectChangeEvent,
} from "@mui/material"
import { Download as DownloadIcon } from "@mui/icons-material"
import type { Order, OrderStatus, PaymentStatus, ShipperAdvice, StatusHistory, ShipperAdviceHistory } from "@/types"
import { formatCurrency, formatDate, generatePDF } from "@/lib/utils"

interface OrderSummaryProps {
  order: Order
  statusHistory: StatusHistory[]
  shipperAdviceHistory: ShipperAdviceHistory[]
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>
  onUpdatePaymentStatus: (
    orderId: string,
    status: PaymentStatus,
    invoiceNumber?: string,
    paymentId?: string,
  ) => Promise<void>
  onUpdateShipperAdvice: (orderId: string, advice: ShipperAdvice) => Promise<void>
}

export default function OrderSummary({
  order,
  statusHistory,
  shipperAdviceHistory,
  onUpdateStatus,
  onUpdatePaymentStatus,
  onUpdateShipperAdvice,
}: OrderSummaryProps) {
  const [status, setStatus] = useState<OrderStatus>(order.status as OrderStatus)
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(order.payment_status as PaymentStatus)
  const [shipperAdvice, setShipperAdvice] = useState<ShipperAdvice | "">("")
  const [invoiceNumber, setInvoiceNumber] = useState(order.invoice_number || "")
  const [paymentId, setPaymentId] = useState(order.payment_id || "")
  const [loading, setLoading] = useState({
    status: false,
    payment: false,
    advice: false,
  })

  const handleStatusChange = async () => {
    if (status === order.status) return

    setLoading({ ...loading, status: true })
    try {
      await onUpdateStatus(order.id, status)
    } finally {
      setLoading({ ...loading, status: false })
    }
  }

  const handlePaymentStatusChange = async () => {
    if (
      paymentStatus === order.payment_status &&
      invoiceNumber === order.invoice_number &&
      paymentId === order.payment_id
    )
      return

    setLoading({ ...loading, payment: true })
    try {
      await onUpdatePaymentStatus(order.id, paymentStatus, invoiceNumber, paymentId)
    } finally {
      setLoading({ ...loading, payment: false })
    }
  }

  const handleShipperAdviceChange = async () => {
    if (!shipperAdvice) return

    setLoading({ ...loading, advice: true })
    try {
      await onUpdateShipperAdvice(order.id, shipperAdvice as ShipperAdvice)
      setShipperAdvice("")
    } finally {
      setLoading({ ...loading, advice: false })
    }
  }

  const handleDownloadPDF = async () => {
    try {
      const pdfBlob = await generatePDF(order)
      const url = URL.createObjectURL(pdfBlob)
      const a = document.createElement("a")
      a.href = url
      a.download = `order-${order.id}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error generating PDF:", error)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "In Process":
        return "primary"
      case "Delivered":
        return "success"
      case "Return":
        return "error"
      default:
        return "default"
    }
  }

  return (
    <Paper sx={{ p: 3 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
        <Typography variant="h5" component="h1">
          Order Summary
        </Typography>
        <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleDownloadPDF}>
          Download PDF
        </Button>
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Typography variant="h6" gutterBottom>
            Order Information
          </Typography>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Order ID
            </Typography>
            <Typography variant="body1">{order.id}</Typography>
          </Box>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Booking Date
            </Typography>
            <Typography variant="body1">{formatDate(order.booking_date)}</Typography>
          </Box>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              COD Amount
            </Typography>
            <Typography variant="body1">{formatCurrency(order.cod_amount)}</Typography>
          </Box>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Total Weight
            </Typography>
            <Typography variant="body1">{order.total_weight} kg</Typography>
          </Box>
        </Grid>

        <Grid item xs={12} md={6}>
          <Typography variant="h6" gutterBottom>
            Consignee Information
          </Typography>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Name
            </Typography>
            <Typography variant="body1">{order.consignee_name}</Typography>
          </Box>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Phone
            </Typography>
            <Typography variant="body1">{order.consignee_phone}</Typography>
          </Box>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Address
            </Typography>
            <Typography variant="body1">{order.consignee_address}</Typography>
          </Box>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              City
            </Typography>
            <Typography variant="body1">{order.consignee_city}</Typography>
          </Box>
        </Grid>

        <Grid item xs={12}>
          <Divider sx={{ my: 2 }} />
          <Typography variant="h6" gutterBottom>
            Order Items
          </Typography>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Grid container spacing={2} sx={{ fontWeight: "bold", mb: 1 }}>
              <Grid item xs={6}>
                Product Description
              </Grid>
              <Grid item xs={3}>
                Quantity
              </Grid>
              <Grid item xs={3}>
                Weight
              </Grid>
            </Grid>
            <Divider />
            {order.items && order.items.length > 0 ? (
              order.items.map((item) => (
                <Grid container spacing={2} key={item.id} sx={{ mt: 1 }}>
                  <Grid item xs={6}>
                    {item.product_description}
                  </Grid>
                  <Grid item xs={3}>
                    {item.quantity}
                  </Grid>
                  <Grid item xs={3}>
                    {item.weight} kg
                  </Grid>
                </Grid>
              ))
            ) : (
              <Typography variant="body2" sx={{ my: 2, fontStyle: "italic" }}>
                No items found for this order.
              </Typography>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12}>
          <Divider sx={{ my: 2 }} />
          <Typography variant="h6" gutterBottom>
            Update Order Status
          </Typography>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={status}
                  label="Status"
                  onChange={(e: SelectChangeEvent<string>) => setStatus(e.target.value as OrderStatus)}
                >
                  <MenuItem value="In Process">In Process</MenuItem>
                  <MenuItem value="Delivered">Delivered</MenuItem>
                  <MenuItem value="Return">Return</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={2}>
              <Button
                variant="contained"
                onClick={handleStatusChange}
                disabled={status === order.status || loading.status}
                fullWidth
              >
                {loading.status ? "Updating..." : "Update"}
              </Button>
            </Grid>
          </Grid>
        </Grid>

        <Grid item xs={12}>
          <Typography variant="h6" gutterBottom>
            Update Payment Status
          </Typography>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={3}>
              <FormControl fullWidth>
                <InputLabel>Payment Status</InputLabel>
                <Select
                  value={paymentStatus}
                  label="Payment Status"
                  onChange={(e: SelectChangeEvent<string>) => setPaymentStatus(e.target.value as PaymentStatus)}
                >
                  <MenuItem value="Yes">Yes</MenuItem>
                  <MenuItem value="No">No</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                label="Invoice Number"
                fullWidth
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                disabled={paymentStatus === "No"}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                label="Payment ID"
                fullWidth
                value={paymentId}
                onChange={(e) => setPaymentId(e.target.value)}
                disabled={paymentStatus === "No"}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <Button
                variant="contained"
                onClick={handlePaymentStatusChange}
                disabled={
                  (paymentStatus === order.payment_status &&
                    invoiceNumber === order.invoice_number &&
                    paymentId === order.payment_id) ||
                  loading.payment
                }
                fullWidth
              >
                {loading.payment ? "Updating..." : "Update"}
              </Button>
            </Grid>
          </Grid>
        </Grid>

        <Grid item xs={12}>
          <Typography variant="h6" gutterBottom>
            Add Shipper Advice
          </Typography>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={10}>
              <FormControl fullWidth>
                <InputLabel>Shipper Advice</InputLabel>
                <Select
                  value={shipperAdvice}
                  label="Shipper Advice"
                  onChange={(e: SelectChangeEvent<string>) => setShipperAdvice(e.target.value as ShipperAdvice)}
                >
                  <MenuItem value="Reattempt">Reattempt</MenuItem>
                  <MenuItem value="Fake Reason">Fake Reason</MenuItem>
                  <MenuItem value="Return Accepted">Return Accepted</MenuItem>
                  <MenuItem value="Reattempt with change address">Reattempt with change address</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={2}>
              <Button
                variant="contained"
                onClick={handleShipperAdviceChange}
                disabled={!shipperAdvice || loading.advice}
                fullWidth
              >
                {loading.advice ? "Adding..." : "Add"}
              </Button>
            </Grid>
          </Grid>
        </Grid>

        <Grid item xs={12} md={6}>
          <Typography variant="h6" gutterBottom>
            Status History
          </Typography>
          <Paper variant="outlined" sx={{ p: 2, maxHeight: 300, overflow: "auto" }}>
            {statusHistory.length > 0 ? (
              statusHistory.map((history) => (
                <Box key={history.id} sx={{ mb: 2 }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Chip label={history.status} color={getStatusColor(history.status)} size="small" />
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(history.created_at)}
                    </Typography>
                  </Box>
                </Box>
              ))
            ) : (
              <Typography variant="body2" sx={{ fontStyle: "italic" }}>
                No status history available.
              </Typography>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Typography variant="h6" gutterBottom>
            Shipper Advice History
          </Typography>
          <Paper variant="outlined" sx={{ p: 2, maxHeight: 300, overflow: "auto" }}>
            {shipperAdviceHistory.length > 0 ? (
              shipperAdviceHistory.map((history) => (
                <Box key={history.id} sx={{ mb: 2 }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Typography variant="body2">{history.advice}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(history.created_at)}
                    </Typography>
                  </Box>
                </Box>
              ))
            ) : (
              <Typography variant="body2" sx={{ fontStyle: "italic" }}>
                No shipper advice history available.
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Paper>
  )
}
