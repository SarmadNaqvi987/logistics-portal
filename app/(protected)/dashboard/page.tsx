"use client"

import { useEffect, useState } from "react"
import { Container, Typography, Box, CircularProgress, Button, Grid } from "@mui/material"
import { CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Invoice, Order, DashboardSummary } from "@/types"
import SummaryCards from "@/components/dashboard/summary-cards"
import InvoiceTable from "@/components/invoices/invoice-table"
import UploadExcelDialog from "@/components/invoices/upload-invoice-dialog"
import OrderTable from "@/components/orders/order-table" // Import OrderTable
import { useAuth } from "@/components/auth-provider"

export default function DashboardPage() {
  const { user } = useAuth()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  // const [orders, setOrders] = useState<Order[]>([])
  const [summary, setSummary] = useState<DashboardSummary>({
    totalInvoices: 0,
    totalShipments: 0,
    totalAmount: 0,
    totalPaid: 0,
    pendingAmount: 0,
    inProgressOrders: 0,
    returnOrders: 0,
    deliveredOrders: 0,
  })
  const [loading, setLoading] = useState(true)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    setLoading(true)
    try {
      // Fetch invoices
      const { data: invoicesData, error: invoicesError } = await supabase
        .from("invoices")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10)

      if (invoicesError) {
        throw invoicesError
      }

      setInvoices(invoicesData as Invoice[])

      // Fetch orders for summary
      const { data: ordersData, error: ordersError } = await supabase.from("orders").select("*")

      if (ordersError) {
        throw ordersError
      }

      // setOrders(ordersData as Order[])

      // Calculate summary
      const totalInvoices = invoicesData.length
      const totalShipments = ordersData.length
      const totalAmount = invoicesData.reduce((sum, invoice) => sum + invoice.total_amount, 0)
      const totalPaid = invoicesData.reduce((sum, invoice) => sum + invoice.total_paid, 0)
      const pendingAmount = totalAmount - totalPaid
      const inProgressOrders = ordersData.filter((order: Order) => order.status === "In Process").length
      const returnOrders = ordersData.filter((order: Order) => order.status === "Return").length
      const deliveredOrders = ordersData.filter((order: Order) => order.status === "Delivered").length

      setSummary({
        totalInvoices,
        totalShipments,
        totalAmount,
        totalPaid,
        pendingAmount,
        inProgressOrders,
        returnOrders,
        deliveredOrders,
      })
    } catch (error) {
      console.error("Error fetching dashboard data:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleUploadExcel = async (data: { invoice: Invoice; orders: any[]; items: any[] }) => {
    try {
      // Insert invoice
      const { error: invoiceError } = await supabase.from("invoices").insert(data.invoice)

      if (invoiceError) throw invoiceError

      // Insert orders
      const { error: ordersError } = await supabase.from("orders").insert(data.orders)

      if (ordersError) throw ordersError

      // Insert order items
      const { error: itemsError } = await supabase.from("order_items").insert(data.items)

      if (itemsError) throw itemsError

      // Insert status history for each order
      const statusHistory = data.orders.map((order) => ({
        id: crypto.randomUUID(),
        order_id: order.id,
        status: order.status,
        updated_by: user?.id || "",
        created_at: new Date().toISOString(),
      }))

      const { error: statusError } = await supabase.from("status_history").insert(statusHistory)

      if (statusError) throw statusError

      // Refresh dashboard data
      fetchDashboardData()
    } catch (error) {
      console.error("Error uploading Excel data:", error)
      throw error
    }
  }

  return (
    <Container maxWidth="xl">
      <Box sx={{ my: 4 }}>
        <Grid container spacing={2}>
          <Grid size={{xs:12}}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
              <Typography variant="h4" component="h1" gutterBottom>
                Dashboard
              </Typography>
              <Box>
                <Button
                  variant="contained"
                  startIcon={<CloudUploadIcon />}
                  onClick={() => setUploadDialogOpen(true)}
                  sx={{ mr: 2 }}
                >
                  Upload Excel
                </Button>
              </Box>
            </Box>
          </Grid>
          <Grid size={{xs:12}}>
            <SummaryCards summary={summary} />
          </Grid>
          <Grid size={{xs:12}}>
            <Typography variant="h5" sx={{ mt: 4, mb: 2 }}>
              Recent Invoices
            </Typography>
            {loading ? (
              <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
                <CircularProgress />
              </Box>
            ) : (
              <InvoiceTable invoices={invoices} />
            )}
          </Grid>
          {/* <Grid item xs={12}>
            <Typography variant="h5" sx={{ mt: 4, mb: 2 }}>
              Recent Orders
            </Typography>
            {loading ? (
              <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
                <CircularProgress />
              </Box>
            ) : (
              <OrderTable orders={orders} />
            )}
          </Grid> */}
        </Grid>
      </Box>

      <UploadExcelDialog
        open={uploadDialogOpen}
        onClose={() => setUploadDialogOpen(false)}
        onUpload={handleUploadExcel}
        userEmail={user?.email || ""}
      />
    </Container>
  )
}
