"use client"

import type React from "react"

import { useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TablePagination,
  Chip,
  IconButton,
  Tooltip,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Box,
} from "@mui/material"
import { Visibility as VisibilityIcon, Download as DownloadIcon, QrCode as QrCodeIcon } from "@mui/icons-material"
import type { Order, OrderStatus, PaymentStatus } from "@/types"
import { formatDate } from "@/lib/utils"
import {
  getOrderProductDetail,
  getOrderQuantity,
  getOrderStatusColor,
  getOrderStatusLabel,
  normalizeOrderStatus,
  ORDER_STATUS_OPTIONS,
  getPaymentStatusColor,
  normalizePaymentStatus,
  PAYMENT_STATUS_OPTIONS,
} from "@/lib/order-display"
import { updateOrderStatus, updatePaymentStatus } from "@/app/app/actions/orders"
import toast, { Toaster } from "react-hot-toast"
import { useAuth } from "@/components/auth-provider"
import { canUpdateOrderStatus, canUpdatePaymentStatus } from "@/lib/order-permissions"
import { tableActionsCellSx, tableActionsHeaderSx, tableScrollContainerSx } from "@/lib/table-actions"
interface OrderTableProps {
  orders: Order[]
  showInvoiceColumn?: boolean
  showTrackingColumn?: boolean
  onDownloadPDF?: (order: Order) => void
  onPrintShippingLabel?: (order: Order) => void
}

export default function OrderTable({
  orders,
  showInvoiceColumn = false,
  showTrackingColumn = true,
  onDownloadPDF,
  onPrintShippingLabel,
}: OrderTableProps) {
  const { user } = useAuth()
  const router = useRouter()
  const canUpdateStatus = canUpdateOrderStatus(user?.role)
  const canUpdatePayment = canUpdatePaymentStatus(user?.role)
  const isViewer = user?.role === "viewer"
  const [tableOrders, setTableOrders] = useState(orders)

  useEffect(() => {
    setTableOrders(orders)
  }, [orders])
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [isPending, startTransition] = useTransition()
  const [editingStatusId, setEditingStatusId] = useState<string | null>(null)
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState("")
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null)
  const handleStatusId = (orderID: string | null) => setEditingStatusId(orderID)
  const handlePaymentId = (orderID: string | null) => setEditingPaymentId(orderID)
  const handleStatusChange = (
    orderId: string,
    newStatus: OrderStatus,
    currentPath: string,
    reason?: string,
    onSuccess?: () => void
  ) => {
    startTransition(() => {
      updateOrderStatus(orderId, newStatus, currentPath, reason)
        .then((result) => {
          if (result.warning) {
            toast.error(result.warning)
          } else {
            toast.success("Status updated")
          }
          setTableOrders((prev) =>
            prev.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    status: newStatus,
                    reason: isViewer
                      ? o.reason
                      : newStatus === "Cancelled"
                        ? (reason ?? "")
                        : "",
                  }
                : o
            )
          )
          onSuccess?.()
          router.refresh()
        })
        .catch((error: { message?: string }) =>
          toast.error(error?.message || "Failed to update status")
        )
    })
  }

  const handlePaymentChange = (orderId: string, newPayment: PaymentStatus, currentPath: string) => {
    startTransition(() => {
      updatePaymentStatus(orderId, newPayment, currentPath)
        .then(() => {
          toast.success("Payment updated")
          //window.location.reload()
          setTableOrders((prev) =>
            prev.map((o) => (o.id === orderId ? { ...o, payment_status: newPayment } : o))
          )
        })
        .catch((error: { message?: string }) =>
          toast.error(error?.message || "Failed to update payment")
        )
    })
  }

  const openCancelDialog = (order: Order) => {
    setCancelOrder(order)
    setCancelReason(order.reason ?? "")
    setCancelDialogOpen(true)
  }

  const closeCancelDialog = () => {
    setCancelDialogOpen(false)
    setCancelOrder(null)
    setCancelReason("")
  }

  const handleCancelSubmit = () => {
    if (!cancelOrder) return

    const trimmedReason = cancelReason.trim()
    if (!trimmedReason) return

    handleStatusChange(
      cancelOrder.id,
      "Cancelled",
      `/invoices/${cancelOrder.invoice_id}`,
      trimmedReason,
      () => {
        closeCancelDialog()
        handleStatusId(null)
      }
    )
  }
  const handleChangePage = (_: unknown, newPage: number) => {
    setPage(newPage)
  }

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(Number.parseInt(event.target.value, 10))
    setPage(0)
  }

  return (
    <Paper sx={{ width: "100%", overflowX: "auto" }}>
      <Toaster />
      <TableContainer sx={{ maxHeight: 440, ...tableScrollContainerSx }}>
        <Table stickyHeader aria-label="orders table" sx={{ minWidth: 1100 }}>
          <TableHead>
            <TableRow sx={{ "& th": { whiteSpace: "nowrap" } }}>
              <TableCell>Serial Number</TableCell>
              <TableCell>Booking Date</TableCell>
              {showTrackingColumn && <TableCell>Tracking Number</TableCell>}
              {showInvoiceColumn && <TableCell>Invoice</TableCell>}
              <TableCell>Consignee Name</TableCell>
              <TableCell>Consignee Address</TableCell>
              <TableCell>Destination</TableCell>
              <TableCell align="right">Weight</TableCell>
              <TableCell align="right">Quantity</TableCell>
              <TableCell>Product Detail</TableCell>
              <TableCell>Order Status</TableCell>
              <TableCell>Payment Status</TableCell>
              <TableCell>Comments</TableCell>
              <TableCell align="center" sx={tableActionsHeaderSx}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {tableOrders.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((order, index) => {
              const quantity = getOrderQuantity(order)
              const productDetail = getOrderProductDetail(order)
              return (
                <TableRow hover key={order.id}>
                  <TableCell>{page * rowsPerPage + index + 1}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDate(order.booking_date)}</TableCell>
                  {showTrackingColumn && <TableCell sx={{ whiteSpace: "nowrap" }}>{order.tracking_id}</TableCell>}
                  {showInvoiceColumn && <TableCell>{order.invoice_number}</TableCell>}
                  <TableCell>{order.consignee_name}</TableCell>
                  <TableCell sx={{ minWidth: 200 }}>{order.consignee_address}</TableCell>
                  <TableCell>{order.consignee_city}</TableCell>
                  <TableCell align="right">{order.total_weight}</TableCell>
                  <TableCell align="right">{quantity ?? "—"}</TableCell>
                  <TableCell sx={{ minWidth: 160 }}>{productDetail || "—"}</TableCell>
                  <TableCell>
                    {canUpdateStatus && editingStatusId === order.id ? (
                      <Select
                        value={normalizeOrderStatus(order.status) ?? ""}
                        size="small"
                        autoFocus
                        onBlur={() => handleStatusId(null)}
                        onChange={(e) => {
                          const selectedStatus = e.target.value as OrderStatus

                          if (selectedStatus === "Cancelled") {
                            openCancelDialog(order)
                            handleStatusId(null)
                            return
                          }

                          handleStatusChange(
                            order.id,
                            selectedStatus,
                            `/invoices/${order.invoice_id}`,
                            undefined,
                            () => handleStatusId(null)
                          )
                        }}
                        sx={{ minWidth: 120 }}
                      >
                        {ORDER_STATUS_OPTIONS.map((status) => (
                          <MenuItem key={status} value={status}>
                            {status}
                          </MenuItem>
                        ))}
                      </Select>
                    ) : (
                      <Chip
                        label={getOrderStatusLabel(order.status)}
                        onClick={canUpdateStatus ? () => handleStatusId(order.id) : undefined}
                        color={getOrderStatusColor(order.status)}
                        size="small"
                        sx={{ cursor: canUpdateStatus ? "pointer" : "default" }}
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    {canUpdatePayment && editingPaymentId === order.id ? (
                      <Select
                        value={normalizePaymentStatus(order.payment_status)}
                        size="small"
                        autoFocus
                        onBlur={() => handlePaymentId(null)}
                        onChange={(e) => {
                          handlePaymentChange(order.id, e.target.value as PaymentStatus, `/invoices/${order.invoice_id}`)
                          handlePaymentId(null)
                        }}
                        sx={{ minWidth: 120 }}
                      >
                        {PAYMENT_STATUS_OPTIONS.map((status) => (
                          <MenuItem key={status} value={status}>
                            {status}
                          </MenuItem>
                        ))}
                      </Select>
                    ) : (
                      <Chip
                        label={normalizePaymentStatus(order.payment_status)}
                        color={getPaymentStatusColor(order.payment_status)}
                        onClick={canUpdatePayment ? () => handlePaymentId(order.id) : undefined}
                        sx={{ cursor: canUpdatePayment ? "pointer" : "default" }}
                        size="small"
                      />
                    )}
                  </TableCell>
                  <TableCell>{order.reason || "N/A"}</TableCell>
                  <TableCell align="center" sx={tableActionsCellSx}>
                    <Box sx={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                      <Tooltip title="View Details">
                        <IconButton component={Link} href={`/orders/${order.id}`} size="small">
                          <VisibilityIcon />
                        </IconButton>
                      </Tooltip>

                      {onDownloadPDF && (
                        <Tooltip title="Download PDF">
                          <IconButton onClick={() => onDownloadPDF(order)} size="small">
                            <DownloadIcon />
                          </IconButton>
                        </Tooltip>
                      )}

                      {onPrintShippingLabel && (
                        <Tooltip title="Print Shipping Label">
                          <IconButton onClick={() => onPrintShippingLabel(order)} size="small">
                            <QrCodeIcon />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        rowsPerPageOptions={[10, 25, 50, 100]}
        component="div"
        count={orders.length}
        rowsPerPage={rowsPerPage}
        page={page}
        onPageChange={handleChangePage}
        onRowsPerPageChange={handleChangeRowsPerPage}
      />
      <Dialog open={cancelDialogOpen} onClose={closeCancelDialog} fullWidth maxWidth="sm">
        <DialogTitle>Cancel Order</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Cancellation Reason"
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            fullWidth
            multiline
            minRows={3}
            disabled={isPending}
            placeholder="Describe why the order is cancelled"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeCancelDialog} disabled={isPending}>
            Close
          </Button>
          <Button
            onClick={handleCancelSubmit}
            disabled={isPending || !cancelReason.trim()}
            variant="contained"
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  )
}
