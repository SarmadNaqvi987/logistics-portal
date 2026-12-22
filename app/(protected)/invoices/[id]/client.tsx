"use client"

import { useState, useEffect, useTransition } from "react"
import { useParams } from "next/navigation"
import {
  Container,
  Typography,
  Box,
  Paper,
  Button,
  CircularProgress,
  Divider,
  Breadcrumbs,
  Link as MuiLink,
} from "@mui/material"
import { ArrowBack as ArrowBackIcon, GetApp as GetAppIcon } from "@mui/icons-material"
import Link from "next/link"
import type { Invoice, Order} from "@/types"
import OrderTable from "@/components/orders/order-table"
import InvoiceSummaryCards from "@/components/invoices/invoice-summary-cards"
import { generateExcel, generateBatchShippingLabelsPDF } from "@/lib/utils"
export default function InvoiceDetailPage({invoiceData,orderData}: {invoiceData: Invoice,orderData:Order[]}) {
  const { id } = useParams()
  const [invoice, setInvoice] = useState<Invoice | null>(invoiceData)
  const [orders, setOrders] = useState<Order[]>(orderData)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setInvoice(invoiceData)
    setOrders(orderData)
  }, [invoiceData, orderData])
  const [generatingExcel, setGeneratingExcel] = useState(false)
  const [generatingLabels, setGeneratingLabels] = useState(false)


  const handleExportExcel = async () => {
    if (orders.length === 0) return

    setGeneratingExcel(true)
    try {
      const excelBlob = await generateExcel(orders)

      // Create a download link for the Excel file
      const url = URL.createObjectURL(excelBlob)
      const link = document.createElement("a")
      link.href = url
      link.download = `invoice_${invoice?.invoice_number || id}_orders.xlsx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error generating Excel:", error)
      alert("Failed to generate Excel file. Please try again.")
    } finally {
      setGeneratingExcel(false)
    }
  }

  const handleGenerateLabels = async () => {
    if (orders.length === 0) return

    setGeneratingLabels(true)
    try {
      const pdfBlob = await generateBatchShippingLabelsPDF(orders)

      // Create a download link for the PDF
      const url = URL.createObjectURL(pdfBlob)
      const link = document.createElement("a")
      link.href = url
      link.download = `shipping_labels_${invoice?.invoice_number || id}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error generating shipping labels:", error)
      alert("Failed to generate shipping labels. Please try again.")
    } finally {
      setGeneratingLabels(false)
    }
  }


  if (error || !invoice) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
          <Typography color="error">{error || "Invoice not found"}</Typography>
        </Box>
      </Container>
    )
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box mb={4}>
        <Breadcrumbs aria-label="breadcrumb">
          <MuiLink component={Link} href="/dashboard" color="inherit">
            Dashboard
          </MuiLink>
          <MuiLink component={Link} href="/invoices" color="inherit">
            Invoices
          </MuiLink>
          <Typography color="textPrimary">{invoice.invoice_number}</Typography>
        </Breadcrumbs>
      </Box>

      <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
        <Box display="flex" alignItems="center">
          <Button component={Link} href="/invoices" startIcon={<ArrowBackIcon />} sx={{ mr: 2 }} variant="outlined">
            Back to Invoices
          </Button>
          <Typography variant="h4" component="h1">
            Invoice: {invoice.invoice_number}
          </Typography>
        </Box>
        <Box>
          <Button
            variant="outlined"
            startIcon={generatingExcel ? <CircularProgress size={20} /> : <GetAppIcon />}
            onClick={handleExportExcel}
            disabled={generatingExcel || orders.length === 0}
            sx={{ mr: 2 }}
          >
            {generatingExcel ? "Generating..." : "Export Excel"}
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={generatingLabels ? <CircularProgress size={20} color="inherit" /> : <GetAppIcon />}
            onClick={handleGenerateLabels}
            disabled={generatingLabels || orders.length === 0}
          >
            {generatingLabels ? "Generating..." : "Generate Shipping Labels"}
          </Button>
        </Box>
      </Box>

      <InvoiceSummaryCards invoice={invoice} orders={orders} />

      <Paper sx={{ mt: 4, p: 3, overflowX: "auto", minWidth: 0 }}>
        <Typography variant="h6" component="h2" gutterBottom>
          Shipments
        </Typography>
        <Divider sx={{ mb: 3 }} />
        <OrderTable orders={orders} showInvoiceColumn={false} />
      </Paper>
    </Container>
  )
}
