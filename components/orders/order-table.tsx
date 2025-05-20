"use client"

import type React from "react"

import { useState } from "react"
import Link from "next/link"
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
} from "@mui/material"
import { Visibility as VisibilityIcon, Download as DownloadIcon, QrCode as QrCodeIcon } from "@mui/icons-material"
import type { Order } from "@/types"
import { formatCurrency, formatDate } from "@/lib/utils"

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
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  const handleChangePage = (_: unknown, newPage: number) => {
    setPage(newPage)
  }

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(Number.parseInt(event.target.value, 10))
    setPage(0)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Delivered":
        return "success"
      case "In Process":
        return "info"
      case "Return":
        return "error"
      default:
        return "default"
    }
  }

  return (
    <Paper sx={{ width: "100%", overflow: "hidden" }}>
      <TableContainer sx={{ maxHeight: 440 }}>
        <Table stickyHeader aria-label="orders table">
          <TableHead>
            <TableRow>
              {showTrackingColumn && <TableCell>Tracking ID</TableCell>}
              {showInvoiceColumn && <TableCell>Invoice</TableCell>}
              <TableCell>Booking Date</TableCell>
              <TableCell>Consignee</TableCell>
              <TableCell>City</TableCell>
              <TableCell>COD Amount</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Payment</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {orders.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((order) => (
              <TableRow hover key={order.id}>
                {showTrackingColumn && <TableCell>{order.tracking_id}</TableCell>}
                {showInvoiceColumn && <TableCell>{order.invoice_number}</TableCell>}
                <TableCell>{formatDate(order.booking_date)}</TableCell>
                <TableCell>{order.consignee_name}</TableCell>
                <TableCell>{order.consignee_city}</TableCell>
                <TableCell>{formatCurrency(order.cod_amount)}</TableCell>
                <TableCell>
                  <Chip
                    label={order.status}
                    color={getStatusColor(order.status) as "success" | "info" | "error" | "default"}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Chip
                    label={order.payment_status}
                    color={order.payment_status === "Yes" ? "success" : "default"}
                    size="small"
                  />
                </TableCell>
                <TableCell align="center">
                  <Tooltip title="View Details">
                    <IconButton component={Link} href={`/orders/${order.id}`} size="small" sx={{ mr: 1 }}>
                      <VisibilityIcon />
                    </IconButton>
                  </Tooltip>

                  {onDownloadPDF && (
                    <Tooltip title="Download PDF">
                      <IconButton onClick={() => onDownloadPDF(order)} size="small" sx={{ mr: 1 }}>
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
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        rowsPerPageOptions={[10, 25, 100]}
        component="div"
        count={orders.length}
        rowsPerPage={rowsPerPage}
        page={page}
        onPageChange={handleChangePage}
        onRowsPerPageChange={handleChangeRowsPerPage}
      />
    </Paper>
  )
}
