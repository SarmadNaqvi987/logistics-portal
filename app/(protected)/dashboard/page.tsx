"use client"

import { useEffect, useState } from "react"
import { Container, Typography, Box, CircularProgress, Button } from "@mui/material"
import { Add as AddIcon, CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Order, DashboardSummary } from "@/types"
import SummaryCards from "@/components/dashboard/summary-cards"
import OrderTable from "@/components/orders/order-table"
import CreateOrderDialog from "@/components/orders/create-order-dialog"
import UploadExcelDialog from "@/components/orders/upload-excel-dialog"
import { useAuth } from "@/components/auth-provider"

export default function DashboardPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [summary, setSummary] = useState<DashboardSummary>({
    totalOrders: 0,
    totalAmount: 0,
    pendingAmount: 0,
    inProgressOrders: 0,
    returnOrders: 0,
    deliveredOrders: 0,
  })
  const [loading, setLoading] = useState(true)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)

  useEffect(() => {
    fetchOrders()
  }, [])

  const fetchOrders = async () => {
    setLoading(true)
    try {
      // Fetch orders
      const { data: ordersData, error: ordersError } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })

      if (ordersError) {
        throw ordersError
      }

      setOrders(ordersData as Order[])

      // Calculate summary
      const totalOrders = ordersData.length
      const totalAmount = ordersData.reduce((sum, order) => sum + order.cod_amount, 0)
      const pendingAmount = ordersData
        .filter((order) => order.payment_status === "No")
        .reduce((sum, order) => sum + order.cod_amount, 0)
      const inProgressOrders = ordersData.filter((order) => order.status === "In Process").length
      const returnOrders = ordersData.filter((order) => order.status === "Return").length
      const deliveredOrders = ordersData.filter((order) => order.status === "Delivered").length

      setSummary({
        totalOrders,
        totalAmount,
        pendingAmount,
        inProgressOrders,
        returnOrders,
        deliveredOrders,
      })
    } catch (error) {
      console.error("Error fetching orders:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateOrder = async (order: Order, items: any[]) => {
    try {
      // Insert order
      const { error: orderError } = await supabase.from("orders").insert(order)

      if (orderError) throw orderError

      // Insert order items
      const { error: itemsError } = await supabase.from("order_items").insert(items)

      if (itemsError) throw itemsError

      // Insert status history
      const { error: statusError } = await supabase.from("status_history").insert({
        id: crypto.randomUUID(),
        order_id: order.id,
        status: order.status,
        updated_by: user?.id || "",
        created_at: new Date().toISOString(),
      })

      if (statusError) throw statusError

      // Refresh orders
      fetchOrders()
    } catch (error) {
      console.error("Error creating order:", error)
      throw error
    }
  }

  const handleUploadExcel = async (data: { orders: Order[]; items: any[] }) => {
    try {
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

      // Refresh orders
      fetchOrders()
    } catch (error) {
      console.error("Error uploading Excel data:", error)
      throw error
    }
  }

  return (
    <Container maxWidth="xl">
      <Box sx={{ my: 1 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
          <Typography variant="h4" component="h1" gutterBottom>
            Dashboard
          </Typography>
          <Box>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setCreateDialogOpen(true)}
              sx={{ mr: 2 }}
            >
              Create New Order
            </Button>
            <Button variant="outlined" startIcon={<CloudUploadIcon />} onClick={() => setUploadDialogOpen(true)}>
              Upload Excel
            </Button>
          </Box>
        </Box>

        <SummaryCards summary={summary} />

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
      </Box>

      <CreateOrderDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSubmit={handleCreateOrder}
      />

      <UploadExcelDialog
        open={uploadDialogOpen}
        onClose={() => setUploadDialogOpen(false)}
        onUpload={handleUploadExcel}
      />
    </Container>
  )
}
