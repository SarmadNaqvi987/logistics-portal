"use client"

import type React from "react"

import { useEffect, useState } from "react"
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
import { Visibility as VisibilityIcon, Payment as PaymentIcon, Delete as DeleteIcon } from "@mui/icons-material"
import type { Invoice } from "@/types"
import { formatCurrency, formatDate } from "@/lib/utils"
import InvoicePaymentDialog from "@/components/invoices/invoice-payment-dialog"
import { useAuth } from "@/components/auth-provider"
import { createClient } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import DeleteInvoiceDialog from "@/components/invoices/delete-invoice-dialog"
import { tableActionsWideCellSx, tableActionsWideHeaderSx, tableScrollContainerSx } from "@/lib/table-actions"
interface InvoiceTableProps {
  invoices: Invoice[]
  onInvoiceUpdated?: () => void
}

export default function InvoiceTable({ invoices, onInvoiceUpdated }: InvoiceTableProps) {
  const { user } = useAuth()
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null)
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const handleChangePage = (_: unknown, newPage: number) => {
    setPage(newPage)
  }

  const handleOpenDeleteDialog = (invoice: Invoice) => {
    setSelectedInvoice(invoice)
    setDeleteDialogOpen(true)
  }

  const handleCloseDeleteDialog = () => {
    setDeleteDialogOpen(false)
    setSelectedInvoice(null)
  }
  useEffect(() => {
    const checkUserRole = async () => {
      if (!user) {
        setIsAdmin(false)
        return
      }

      try {
        // const { data, error } = await supabase.from("users").select("role").eq("id", user.id).single()

        // if (error) throw error

        setIsAdmin(user.role === "admin" || user.role === "super_admin")
      } catch (error) {
        console.error("Error checking user role:", error)
        setIsAdmin(false)
      }
    }

    checkUserRole()
  }, [user])
  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(Number.parseInt(event.target.value, 10))
    setPage(0)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Paid":
        return "success"
      case "Partial":
        return "warning"
      case "Overdue":
        return "error"
      default:
        return "default"
    }
  }

  const handleOpenPaymentDialog = (invoice: Invoice) => {
    setSelectedInvoice(invoice)
    setPaymentDialogOpen(true)
  }

  const handleClosePaymentDialog = () => {
    setPaymentDialogOpen(false)
    setSelectedInvoice(null)
  }

  const handleInvoiceUpdated = () => {
    if (onInvoiceUpdated) {
      onInvoiceUpdated()
    }
  }
  console.log("Rendering InvoiceTable with invoices:", invoices)
  return (
    <>
      <Paper sx={{ width: "100%", overflowX: "auto" }}>
        <TableContainer sx={{ maxHeight: 440, ...tableScrollContainerSx }}>
          <Table stickyHeader aria-label="invoices table" sx={{ minWidth: 980 }}>
            <TableHead>
              <TableRow>
                <TableCell>Invoice Number</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Created By</TableCell>
                <TableCell>Shipments</TableCell>
                <TableCell>Total Amount</TableCell>
                <TableCell>Paid Amount</TableCell>
                <TableCell>Paymnet Status</TableCell>
                <TableCell>Cheque Details</TableCell>

                <TableCell align="center" sx={tableActionsWideHeaderSx}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoices.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((invoice) => (
                <TableRow hover key={invoice.id}>
                  <TableCell component="th" scope="row">
                    {invoice.invoice_number}
                  </TableCell>
                  <TableCell>{formatDate(invoice.created_at)}</TableCell>
                  <TableCell>{invoice.created_by}</TableCell>
                  <TableCell>{invoice.total_shipments}</TableCell>
                  <TableCell>{formatCurrency(invoice.total_amount)}</TableCell>
                  <TableCell>{formatCurrency(invoice.total_paid)}</TableCell>
                  <TableCell>
                    <Chip
                      label={invoice.status}
                      color={getStatusColor(invoice.status) as "success" | "warning" | "error" | "default"}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {invoice.cheque_number ? (
                      <Tooltip title={`Date: ${invoice.cheque_date ? formatDate(invoice.cheque_date) : "N/A"}`}>
                        <span>{invoice.cheque_number}</span>
                      </Tooltip>
                    ) : (
                      <span>-</span>
                    )}
                  </TableCell>
                  <TableCell align="center" sx={tableActionsWideCellSx}>
                    <Tooltip title="View Details">
                      <IconButton component={Link} href={`/invoices/${invoice.id}`} size="small">
                        <VisibilityIcon />
                      </IconButton>
                    </Tooltip>
                    {isAdmin && (
                      <>
                        <Tooltip title="Update Payment">
                          <IconButton size="small" onClick={() => handleOpenPaymentDialog(invoice)} color="secondary">
                            <PaymentIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Invoice">
                          <IconButton size="small" onClick={() => handleOpenDeleteDialog(invoice)} color="error">
                            <DeleteIcon />
                          </IconButton>
                        </Tooltip>
                      </>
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
          count={invoices.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </Paper>

      {/* Payment Dialog */}
      {selectedInvoice && (
        <>
          <InvoicePaymentDialog
            open={paymentDialogOpen}
            onClose={handleClosePaymentDialog}
            invoice={selectedInvoice}
            onInvoiceUpdated={handleInvoiceUpdated}
          />
          <DeleteInvoiceDialog
            open={deleteDialogOpen}
            onClose={handleCloseDeleteDialog}
            invoice={selectedInvoice}
            onInvoiceDeleted={handleInvoiceUpdated}
          />
        </>
      )}
    </>
  )
}
