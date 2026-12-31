"use client"

import { useState, useEffect } from "react"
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
  Card,
  CardContent,
  CardHeader,
  Avatar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,

  Stack,
  type SelectChangeEvent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material"
import {
  Download as DownloadIcon,
  LocalShipping as ShippingIcon,
  Person as PersonIcon,
  Inventory as InventoryIcon,
  History as HistoryIcon,
  Update as UpdateIcon,
  Payment as PaymentIcon,
  Add as AddIcon,
  QrCode as QrCodeIcon,
  Edit as EditIcon,
} from "@mui/icons-material"
import type { Order, OrderStatus, PaymentStatus, ShipperAdvice, StatusHistory, ShipperAdviceHistory, OrderItem } from "@/types"
import {
  getOrderStatusColor,
  getOrderQuantity,
  getOrderStatusLabel,
  isDeliveredStatus,
  normalizeOrderStatus,
  ORDER_STATUS,
  ORDER_STATUS_OPTIONS,
  getPaymentStatusColor,
  isPaymentReceived,
  normalizePaymentStatus,
  PAYMENT_STATUS_OPTIONS,
  getOrderStatusDescription,
} from "@/lib/order-display"
// import { formatCurrency, formatDate, generatePDF } from "@/lib/utils"
import { formatCurrency, formatDate, generatePDF, generateShippingLabelPDF } from "@/lib/utils"
import OrderEditDialog from "./order-edit-dialog"
import { useAuth } from "@/components/auth-provider"
import { supabase } from "@/lib/supabase"
import { canEditOrderComments, canEditOrderDetails, canUpdateOrderStatus, canUpdatePaymentStatus } from "@/lib/order-permissions"

function formatStatusHistoryDateTime(date: string): string {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return date
  return parsed.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

interface OrderSummaryProps {
  order: Order
  statusHistory: StatusHistory[]
  shipperAdviceHistory: ShipperAdviceHistory[]
  orderItems: OrderItem[]
  onUpdateStatus: (orderId: string, status: OrderStatus, reason?: string) => Promise<void>
  onUpdatePaymentStatus: (
    orderId: string,
    status: PaymentStatus,
    invoiceNumber?: string,
    paymentId?: string,
  ) => Promise<void>
  onUpdateShipperAdvice: (orderId: string, advice: ShipperAdvice) => Promise<void>
  onUpdateComments?: (orderId: string, comments: string) => Promise<void>
}

export default function OrderSummary({
  order,
  statusHistory,
  shipperAdviceHistory,
  orderItems,
  onUpdateStatus,
  onUpdatePaymentStatus,
  onUpdateShipperAdvice,
  onUpdateComments,
}: OrderSummaryProps) {
  const { user } = useAuth()
  const [status, setStatus] = useState<OrderStatus>(normalizeOrderStatus(order.status) ?? ORDER_STATUS.BOOKED)
  const canUpdateStatus = canUpdateOrderStatus(user?.role)
  const canUpdatePayment = canUpdatePaymentStatus(user?.role)
  const canEditOrder = canEditOrderDetails(user?.role)
  const canEditComments = canEditOrderComments(user?.role)
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(normalizePaymentStatus(order.payment_status))
  const [shipperAdvice, setShipperAdvice] = useState<ShipperAdvice | "">("")
  // Not editable on this page; the existing value is still sent with payment updates.
  const [invoiceNumber] = useState(order.invoice_number || "")
  const [paymentId, setPaymentId] = useState(order.payment_id || "")
  const [loading, setLoading] = useState({
    status: false,
    payment: false,
    advice: false,
    comments: false,
    pdf: false,
    shippingLabel: false,
  })
  const [comments, setComments] = useState(order.reason || "")
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState(order.reason || "")

  // Check if user is admin
  useEffect(() => {
    const checkUserRole = async () => {
      if (!user) {
        setIsAdmin(false)
        return
      }

      try {
        // const { data, error } = await supabase.from("users").select("role").eq("id", user.id).single()

        // if (error) throw error
        // console.log(data,"data")
        setIsAdmin(user.role === "admin" || user.role === "super_admin")
      } catch (error) {
        console.error("Error checking user role:", error)
        setIsAdmin(false)
      }
    }

    checkUserRole()
  }, [user])

  useEffect(() => {
    setStatus(normalizeOrderStatus(order.status) ?? ORDER_STATUS.BOOKED)
    setPaymentStatus(normalizePaymentStatus(order.payment_status))
    setComments(order.reason || "")
  }, [order.status, order.payment_status, order.reason])

  const handleStatusChange = async () => {
    if (status === order.status) return; // a legacy stored value (e.g. "Re Attempt") counts as a change and is saved as the new value

    if (status === "Cancelled") {
      setCancelReason(order.reason || "");
      setCancelDialogOpen(true);
      return;
    }

    setLoading({ ...loading, status: true });
    try {
      await onUpdateStatus(order.id, status);
    } finally {
      setLoading({ ...loading, status: false });
    }
  }


  const handleOpenEditDialog = () => {
    setEditDialogOpen(true)
  }

  const handleCloseEditDialog = () => {
    setEditDialogOpen(false)
  }

  const handleOrderUpdated = () => {
    // Refresh the page to show updated order details
    window.location.reload()
  }
  const handlePaymentStatusChange = async () => {
    if (
      paymentStatus === order.payment_status && // legacy values (e.g. "N/A") count as a change and are saved as the new value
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

  const handleDownloadShippingLabel = async () => {
    setLoading({ ...loading, shippingLabel: true })
    try {
      const pdfBlob = await generateShippingLabelPDF(order)
      const url = URL.createObjectURL(pdfBlob)
      const a = document.createElement("a")
      a.href = url
      a.download = `shipping-label-${order.id.substring(0, 8)}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error generating shipping label:", error)
    } finally {
      setLoading({ ...loading, shippingLabel: false })
    }
  }


  const handleDownloadPDF = async () => {
    setLoading({ ...loading, pdf: true })
    try {
      const pdfBlob = await generatePDF(order)
      const url = URL.createObjectURL(pdfBlob)
      const a = document.createElement("a")
      a.href = url
      a.download = `order-${order.id.substring(0, 8)}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error generating PDF:", error)
    } finally {
      setLoading({ ...loading, pdf: false })
    }
  }

  const getStatusIcon = (status: string) => {
    const current = normalizeOrderStatus(status)
    const icon =
      current === ORDER_STATUS.DELIVERED ? (
        <ShippingIcon />
      ) : current === ORDER_STATUS.RETURN_IN_TRANSIT || current === ORDER_STATUS.RETURN_TO_SHIPPER ? (
        <HistoryIcon />
      ) : current ? (
        <UpdateIcon />
      ) : undefined
    return <Chip icon={icon} label={getOrderStatusLabel(status)} color={getOrderStatusColor(status)} size="small" />
  }

  return (
    <Box sx={{ mb: 6 }}>
      {/* Header */}
      <OrderEditDialog
        open={editDialogOpen}
        onClose={handleCloseEditDialog}
        order={order}
        onOrderUpdated={handleOrderUpdated}
      />
      <Paper
        elevation={0}
        sx={{
          p: 3,
          mb: 3,
          borderRadius: 2,
          background: "linear-gradient(135deg,rgb(44, 44, 44) 0%, rgb(44, 44, 44) 100%)",
          color: "white",
        }}
      >
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Box>
            <Typography variant="h4" component="h1" gutterBottom fontWeight="bold">
              Order Summary
            </Typography>
            <Typography variant="subtitle1">
              Order ID: <strong>{order.order_id}</strong>
            </Typography>
            <Typography variant="subtitle1">
              Tracking ID: <strong>{order.tracking_id}</strong>
            </Typography>
          </Box>
          <Stack direction="row" spacing={2}>

            {canEditOrder && (
            <Button
              variant="contained"
              startIcon={<EditIcon />}
              onClick={handleOpenEditDialog}
              sx={{ bgcolor: "#e90100", color: "white", "&:hover": { bgcolor: "#c70000" } }}
            >
              Edit Order
            </Button>
            )}
            <Button
              variant="contained"
              color="secondary"
              startIcon={<QrCodeIcon />}
              onClick={handleDownloadShippingLabel}
              disabled={loading.shippingLabel}
              sx={{ bgcolor: "#e90100", color: "white", "&:hover": { bgcolor: "#c70000" } }}
            >
              {loading.shippingLabel ? "Generating..." : "Shipping Label"}
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<DownloadIcon />}
              onClick={handleDownloadPDF}
              disabled={loading.pdf}
            // sx={{ bgcolor: "white", color: "#1976d2", "&:hover": { bgcolor: "#f5f5f5" } }}
            >
              {loading.pdf ? "Generating..." : "Download PDF"}
            </Button>
          </Stack>
        </Box>
      </Paper>

      <Grid container spacing={3}>
        {/* Order Information */}
        <Grid size={{ xs: 12, md: 4, sm: 6 }}>
          <Card elevation={2} sx={{ height: "100%", borderRadius: 2 }}>
            <CardHeader
              avatar={
                <Avatar sx={{ bgcolor: "#1976d2" }}>
                  <ShippingIcon />
                </Avatar>
              }
              title="Order Information"
              titleTypographyProps={{ variant: "h6", fontWeight: "bold" }}
            />
            <Divider />
            <CardContent>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    Booking Date
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {formatDate(order.booking_date)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    Status
                  </Typography>
                  <Box>{getStatusIcon(order.status)}</Box>
                </Grid>
                {/* <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    COD Amount
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {formatCurrency(order.cod_amount)}
                  </Typography>
                </Grid> */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    Payment Status
                  </Typography>
                  <Box>
                    <Chip
                      label={normalizePaymentStatus(order.payment_status)}
                      color={getPaymentStatusColor(order.payment_status)}
                      size="small"
                    />
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    Total Weight
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {order.total_weight} kg
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    Quantity
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {getOrderQuantity({ items: orderItems }) ?? "—"}
                  </Typography>
                </Grid>
                {order.payment_id && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Typography variant="body2" color="text.secondary">
                      Payment ID
                    </Typography>
                    <Typography variant="body1" fontWeight="medium">
                      {order.payment_id}
                    </Typography>
                  </Grid>
                )}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Consignee Information */}
        <Grid size={{ xs: 12, md: 4, sm: 6 }}>
          <Card elevation={2} sx={{ height: "100%", borderRadius: 2 }}>
            <CardHeader
              avatar={
                <Avatar sx={{ bgcolor: "#2e7d32" }}>
                  <PersonIcon />
                </Avatar>
              }
              title="Consignee Information"
              titleTypographyProps={{ variant: "h6", fontWeight: "bold" }}
            />
            <Divider />
            <CardContent>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    Name
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {order.consignee_name}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    Phone
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {order.consignee_phone}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Typography variant="body2" color="text.secondary">
                    Address
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {order.consignee_address}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    City
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {order.consignee_city}
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4, sm: 6 }}>
          <Card elevation={2} sx={{ borderRadius: 2 }}>
            <CardHeader
              avatar={
                <Avatar sx={{ bgcolor: "#0288d1" }}>
                  <HistoryIcon />
                </Avatar>
              }
              title="Status History"
              titleTypographyProps={{ variant: "h6", fontWeight: "bold" }}
            />
            <Divider />
            <CardContent sx={{ maxHeight: 360, overflow: "auto" }}>
              {statusHistory.length > 0 ? (
                <Stack spacing={1.25}>
                  {statusHistory.map((history, index) => {
                    const description = getOrderStatusDescription(history.status)
                    const isLatest = index === 0
                    return (
                      <Box
                        key={history.id}
                        sx={{
                          px: 1.5,
                          py: 1.25,
                          borderRadius: 1.5,
                          bgcolor: isLatest ? "#f3f8fc" : "#f7f7f7",
                          border: "1px solid",
                          borderColor: isLatest ? "#d6e6f2" : "#eeeeee",
                        }}
                      >
                        <Box
                          sx={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 1,
                            flexWrap: "wrap",
                          }}
                        >
                          {getStatusIcon(history.status)}
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ whiteSpace: "nowrap", ml: "auto" }}
                          >
                            {formatStatusHistoryDateTime(history.created_at)}
                          </Typography>
                        </Box>
                        {description && (
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ mt: 0.75, lineHeight: 1.45 }}
                          >
                            {description}
                          </Typography>
                        )}
                      </Box>
                    )
                  })}
                </Stack>
              ) : (
                <Box sx={{ p: 3, textAlign: "center" }}>
                  <Typography variant="body2" sx={{ fontStyle: "italic", color: "text.secondary" }}>
                    No status history available.
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Order Items */}
        <Grid size={{ xs: 12 }}>
          <Card elevation={2} sx={{ borderRadius: 2 }}>
            <CardHeader
              avatar={
                <Avatar sx={{ bgcolor: "#ed6c02" }}>
                  <InventoryIcon />
                </Avatar>
              }
              title="Order Items"
              titleTypographyProps={{ variant: "h6", fontWeight: "bold" }}
            />
            <Divider />
            <CardContent>
              <TableContainer>
                <Table aria-label="order items table">
                  <TableHead>
                    <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
                      <TableCell sx={{ fontWeight: "bold" }}>Product Description</TableCell>
                      {/* <TableCell sx={{ fontWeight: "bold" }}>Product Detail</TableCell> */}
                      <TableCell sx={{ fontWeight: "bold" }}>Quantity</TableCell>
                      <TableCell sx={{ fontWeight: "bold" }}>Weight</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {orderItems && orderItems.length > 0 ? (
                      orderItems.map((item) => (
                        <TableRow key={item.id} hover>
                          <TableCell>{item.product_description}</TableCell>
                          {/* <TableCell>{item.product_detail}</TableCell> */}
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>{item.weight} kg</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={3} align="center" sx={{ py: 3 }}>
                          <Typography variant="body2" sx={{ fontStyle: "italic" }}>
                            No items found for this order.
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Card elevation={2} sx={{ borderRadius: 2 }}>
            <CardHeader
              avatar={
                <Avatar sx={{ bgcolor: "#5e35b1" }}>
                  <EditIcon />
                </Avatar>
              }
              title="Received by"
              titleTypographyProps={{ variant: "h6", fontWeight: "bold" }}
            />
            <Divider />
            <CardContent>
              {canEditComments && onUpdateComments ? (
                <Grid container spacing={2} alignItems="flex-start">
                  <Grid size={{ xs: 12, md: 9 }}>
                    <TextField
                      label="Received by"
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      fullWidth
                      multiline
                      minRows={3}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <Button
                      variant="contained"
                      fullWidth
                      disabled={loading.comments || comments.trim() === (order.reason || "").trim()}
                      onClick={async () => {
                        setLoading({ ...loading, comments: true })
                        try {
                          await onUpdateComments(order.id, comments)
                        } finally {
                          setLoading({ ...loading, comments: false })
                        }
                      }}
                      sx={{ height: "56px" }}
                    >
                      {loading.comments ? "Saving..." : "Save Received by"}
                    </Button>
                  </Grid>
                </Grid>
              ) : (
                <Typography variant="body1">{order.reason || "N/A"}</Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Update Order Status */}
        {canUpdateStatus && <Grid size={{ xs: 12, md: 6, sm: 6 }}>
          <Card elevation={2} sx={{ borderRadius: 2 }}>
            <CardHeader
              avatar={
                <Avatar sx={{ bgcolor: "#0288d1" }}>
                  <UpdateIcon />
                </Avatar>
              }
              title="Update Order Status"
              titleTypographyProps={{ variant: "h6", fontWeight: "bold" }}
            />
            <Divider />
            <CardContent>
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12, md: 8 }}>
                  <FormControl fullWidth>
                    <InputLabel>Status</InputLabel>
                    <Select
                      value={status}
                      label="Status"
                      disabled={isDeliveredStatus(order.status)}
                      onChange={(e: SelectChangeEvent<string>) => setStatus(e.target.value as OrderStatus)}
                    >
                      {ORDER_STATUS_OPTIONS.map((status) => (
                        <MenuItem key={status} value={status}>
                          {status}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <Button
                    variant="contained"
                    onClick={handleStatusChange}
                    disabled={isDeliveredStatus(order.status)}
                    fullWidth
                    sx={{ height: "56px" }}
                  >
                    {loading.status ? "Updating..." : "Update"}
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>}

        {/* Update Payment Status */}
        {canUpdatePayment && <Grid size={{ xs: 12, md: 6, sm: 6 }}>
          <Card elevation={2} sx={{ borderRadius: 2 }}>
            <CardHeader
              avatar={
                <Avatar sx={{ bgcolor: "#2e7d32" }}>
                  <PaymentIcon />
                </Avatar>
              }
              title="Update Payment Status"
              titleTypographyProps={{ variant: "h6", fontWeight: "bold" }}
            />
            <Divider />
            <CardContent>
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12 }}>
                  <FormControl fullWidth>
                    <InputLabel>Payment Status</InputLabel>
                    <Select
                      value={paymentStatus}
                      label="Payment Status"
                      disabled={isPaymentReceived(order.payment_status)}
                      onChange={(e: SelectChangeEvent<string>) => setPaymentStatus(e.target.value as PaymentStatus)}
                    >
                      {PAYMENT_STATUS_OPTIONS.map((option) => (
                        <MenuItem key={option} value={option}>
                          {option}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                {/* <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Payment ID"
                    fullWidth
                    value={paymentId}
                    onChange={(e) => setPaymentId(e.target.value)}
                    disabled={paymentStatus === "Yes"}
                  />
                </Grid> */}
                <Grid size={{ xs: 8 }}></Grid>
                <Grid size={{ xs: 4 }}>
                  <Button
                    variant="contained"
                    onClick={handlePaymentStatusChange}
                    disabled={
                      isPaymentReceived(order.payment_status) ||
                      loading.payment
                    }
                    fullWidth
                    sx={{ height: "56px" }}
                  >
                    {loading.payment ? "Updating..." : "Update"}
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>}

        {/* Add Shipper Advice */}
        {canEditOrder && <Grid size={{ xs: 12, md: 6, sm: 6 }}>
          <Card elevation={2} sx={{ borderRadius: 2 }}>
            <CardHeader
              avatar={
                <Avatar sx={{ bgcolor: "#d32f2f" }}>
                  <AddIcon />
                </Avatar>
              }
              title="Add Shipper Advice"
              titleTypographyProps={{ variant: "h6", fontWeight: "bold" }}
            />
            <Divider />
            <CardContent>
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12, md: 8 }}>
                  <FormControl fullWidth>
                    <InputLabel>Shipper Advice</InputLabel>
                    <Select
                      value={shipperAdvice}
                      label="Shipper Advice"
                      disabled={isPaymentReceived(order.payment_status)}
                      onChange={(e: SelectChangeEvent<string>) => setShipperAdvice(e.target.value as ShipperAdvice)}
                    >
                      <MenuItem value="Reattempt">Reattempt</MenuItem>
                      <MenuItem value="Fake Reason">Fake Reason</MenuItem>
                      <MenuItem value="Return Accepted">Return Accepted</MenuItem>
                      <MenuItem value="Reattempt with change address">Reattempt with change address</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <Button
                    variant="contained"
                    onClick={handleShipperAdviceChange}
                    disabled={!shipperAdvice || loading.advice || isPaymentReceived(order.payment_status)}
                    fullWidth
                    sx={{ height: "56px" }}
                  >
                    {loading.advice ? "Adding..." : "Add Advice"}
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>}
        {canEditOrder && <Grid size={{ xs: 12, md: 6, sm: 6 }}>
          <Card elevation={2} sx={{ borderRadius: 2 }}>
            <CardHeader
              avatar={
                <Avatar sx={{ bgcolor: "#d32f2f" }}>
                  <HistoryIcon />
                </Avatar>
              }
              title="Shipper Advice History"
              titleTypographyProps={{ variant: "h6", fontWeight: "bold" }}
            />
            <Divider />
            <CardContent sx={{ maxHeight: 300, overflow: "auto" }}>
              {shipperAdviceHistory.length > 0 ? (
                <Stack spacing={2}>
                  {shipperAdviceHistory.map((history) => (
                    <Box
                      key={history.id}
                      sx={{
                        p: 2,
                        borderRadius: 1,
                        bgcolor: "#f5f5f5",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="body2" fontWeight="medium">
                        {history.advice}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(history.created_at)}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              ) : (
                <Box sx={{ p: 3, textAlign: "center" }}>
                  <Typography variant="body2" sx={{ fontStyle: "italic", color: "text.secondary" }}>
                    No shipper advice history available.
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>}
      </Grid>
      {/* Cancel Reason Dialog */}
      <Dialog open={cancelDialogOpen} onClose={() => setCancelDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Cancellation Comments</DialogTitle>
        <DialogContent>
          <TextField
            label="Comments"
            fullWidth
            multiline
            minRows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={async () => {
              setLoading({ ...loading, status: true });
              try {
                await onUpdateStatus(order.id, "Cancelled", cancelReason);
                setCancelDialogOpen(false);
              } finally {
                setLoading({ ...loading, status: false });
              }
            }}
            disabled={!cancelReason.trim()}
            variant="contained"
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
