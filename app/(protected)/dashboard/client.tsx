"use client"

import { useEffect, useState } from "react"
import { Container, Typography, Box, Button, Grid, Stack, FormControl, InputLabel, Select, MenuItem } from "@mui/material"
import { CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Invoice, DashboardSummary, Order } from "@/types"
import SummaryCards from "@/components/dashboard/summary-cards"
import UploadExcelDialog from "@/components/invoices/upload-invoice-dialog"
import OrderTable from "@/components/orders/order-table"
import OrderTrackingSearch, { filterOrdersByTrackingNumber } from "@/components/orders/order-tracking-search"
import { useAuth } from "@/components/auth-provider"
import CompanyDropdown from "@/components/company-selection/company-dropdown"
import { useCompanySelection } from "@/components/company-selection/company-selection-context"
import { toast } from "react-hot-toast"
import { useRouter } from "next/navigation"

export default function DashboardPage({ orders, sort, summary }: { orders: Order[], sort: string, summary: DashboardSummary }) {
  const { user } = useAuth()
  const { selectedCompanyId, availableCompanies } = useCompanySelection()
  const router = useRouter()
  const [tableOrders, setTableOrders] = useState<Order[]>(orders)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [trackingSearch, setTrackingSearch] = useState("")
  const [sortOrder, setSortOrder] = useState(sort || 'daily');
  const visibleOrders = filterOrdersByTrackingNumber(tableOrders, trackingSearch)
  useEffect(() => {
    setTableOrders(orders)
  }, [orders])
  const selectedCompany = availableCompanies.find((company) => company.id === selectedCompanyId)
  const currentCompany = selectedCompany ?? user?.company ?? null
  const selectedCompanyName = currentCompany?.name ?? null

  const handleSortChange = (event: any) => {
    const newSort = event.target.value;
    setSortOrder(newSort);
    const params = new URLSearchParams(window.location.search);
    if (newSort) {
      params.set('sort', newSort);
    }
    window.location.search = params.toString();
  };

  const handleUploadExcel = async (data: { invoice: Invoice; orders: any[]; items: any[] }) => {
    try {
      const companyId = selectedCompanyId ?? user?.company_id ?? null

      if (!companyId && user?.role !== "super_admin") {
        throw new Error("You must be assigned to a company before uploading invoices.")
      }

      if (!companyId && user?.role === "super_admin") {
        throw new Error("Select a company before uploading invoices.")
      }

      const invoicePayload = { ...data.invoice, company_id: companyId }
      const ordersPayload = data.orders.map((order) => ({
        ...order,
        company_id: companyId,
      }))
      const itemsPayload = data.items.map((item) => ({
        ...item,
        company_id: companyId,
      }))

      const { error: invoiceError } = await supabase.from("invoices").insert(invoicePayload)

      if (invoiceError) throw invoiceError

      const { error: ordersError } = await supabase.from("orders").insert(ordersPayload)

      if (ordersError) throw ordersError

      const { error: itemsError } = await supabase.from("order_items").insert(itemsPayload)

      if (itemsError) throw itemsError

      const statusHistory = ordersPayload.map((order) => ({
        id: crypto.randomUUID(),
        order_id: order.id,
        status: order.status,
        updated_by: user?.id || "",
        created_at: new Date().toISOString(),
        company_id: companyId,
      }))

      const { error: statusError } = await supabase.from("status_history").insert(statusHistory)
      if (statusError) throw statusError

      toast.success("Orders uploaded successfully")
      setUploadDialogOpen(false)
      router.refresh()
    } catch (error: any) {
      console.error("Error uploading Excel data:", error)

      toast.error(error.message || "Failed to upload invoices")
      throw error
    }
  }

  return (
    <Container maxWidth="xl">
      <Box sx={{ my: 4 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
              <Typography variant="h4" component="h1" gutterBottom>
                Dashboard
              </Typography>
              <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                <CompanyDropdown showAllOption={user?.role === "super_admin"} />
                {user?.role !== 'viewer' && (
                  <>
                    <FormControl sx={{ flex: 1 }} >
                      <InputLabel>Date Filter</InputLabel>
                      <Select value={sortOrder} onChange={handleSortChange} label="Sort by">
                        <MenuItem value="daily">Daily</MenuItem>
                        <MenuItem value="weekly">Weekly</MenuItem>
                        <MenuItem value="monthly">Monthly</MenuItem>
                      </Select>
                    </FormControl>
                    <Button
                      variant="contained"
                      startIcon={<CloudUploadIcon />}
                      onClick={() => setUploadDialogOpen(true)}
                      sx={{ mr: 2 }}
                    >
                      Upload Excel
                    </Button>
                  </>
                )}
              </Stack>
            </Box>
          </Grid>
          {user?.role !== 'viewer' && <Grid size={{ xs: 12 }}>
            <SummaryCards summary={summary} />
          </Grid>}
          <Grid size={{ xs: 12 }}>
            <Typography variant="h5" sx={{ mt: 4, mb: 2 }}>
              Tracking ID
            </Typography>
            <OrderTrackingSearch value={trackingSearch} onChange={setTrackingSearch} />

            {tableOrders.length === 0 ? (
              <Typography color="text.secondary">No orders found.</Typography>
            ) : visibleOrders.length === 0 ? (
              <Typography color="text.secondary">No orders found for this tracking number.</Typography>
            ) : (
              <OrderTable orders={visibleOrders} />
            )}
          </Grid>
        </Grid>
      </Box>

      {user?.role !== 'viewer' && (
        <UploadExcelDialog
          open={uploadDialogOpen}
          onClose={() => setUploadDialogOpen(false)}
          onUpload={handleUploadExcel}
          userEmail={user?.email || ""}
          companyId={selectedCompanyId ?? user?.company_id ?? null}
          companyName={selectedCompanyName}
          invoicePrefix={currentCompany?.invoice_prefix ?? null}
          orderPrefix={currentCompany?.order_prefix ?? null}
        />
      )}
    </Container>
  )
}
