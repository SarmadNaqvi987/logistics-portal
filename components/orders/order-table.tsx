"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Button,
  Chip,
} from "@mui/material"
import { Visibility as VisibilityIcon } from "@mui/icons-material"
import type { Order } from "@/types"
import { formatCurrency } from "@/lib/utils"

interface OrderTableProps {
  orders: Order[]
}

export default function OrderTable({ orders }: OrderTableProps) {
  const router = useRouter()
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  const handleChangePage = (event: unknown, newPage: number) => {
    setPage(newPage)
  }

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(Number.parseInt(event.target.value, 10))
    setPage(0)
  }

  const handleViewOrder = (orderId: string) => {
    router.push(`/orders/${orderId}`)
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

  const getPaymentStatusColor = (status: string) => {
    return status === "Yes" ? "success" : "warning"
  }

  // Apply pagination
  const displayedOrders = orders.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  return (
    <Paper sx={{ width: "100%", overflow: "hidden" }}>
      <TableContainer sx={{ maxHeight: 440 }}>
        <Table stickyHeader aria-label="orders table">
          <TableHead>
            <TableRow>
              <TableCell>Sr.</TableCell>
              <TableCell>Order ID</TableCell>
              <TableCell>Consignee Name</TableCell>
              <TableCell>Phone</TableCell>
              <TableCell>COD Amount</TableCell>
              <TableCell>Payment Status</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {displayedOrders.map((order, index) => (
              <TableRow hover key={order.id}>
                <TableCell>{page * rowsPerPage + index + 1}</TableCell>
                <TableCell>{order.id.substring(0, 8)}</TableCell>
                <TableCell>{order.consignee_name}</TableCell>
                <TableCell>{order.consignee_phone}</TableCell>
                <TableCell>{formatCurrency(order.cod_amount)}</TableCell>
                <TableCell>
                  <Chip label={order.payment_status} color={getPaymentStatusColor(order.payment_status)} size="small" />
                </TableCell>
                <TableCell>
                  <Chip label={order.status} color={getStatusColor(order.status)} size="small" />
                </TableCell>
                <TableCell>
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<VisibilityIcon />}
                    onClick={() => handleViewOrder(order.id)}
                  >
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        rowsPerPageOptions={[5, 10, 25]}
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
