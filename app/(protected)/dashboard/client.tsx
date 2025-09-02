"use client"

import { useEffect, useState } from "react"
import { Container, Typography, Box, CircularProgress, Button, Grid, Stack, FormControl, InputLabel, Select, MenuItem, TextField } from "@mui/material"
import { CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Invoice, Order, DashboardSummary } from "@/types"
import SummaryCards from "@/components/dashboard/summary-cards"
import InvoiceTable from "@/components/invoices/invoice-table"
import UploadExcelDialog from "@/components/invoices/upload-invoice-dialog"
import OrderTable from "@/components/orders/order-table" // Import OrderTable
import { useAuth } from "@/components/auth-provider"

export default function DashboardPage({ invoice, sort, summary }: { invoice: Invoice[], sort: string, summary: DashboardSummary }) {
  const { user } = useAuth()
  const [invoices, setInvoices] = useState<Invoice[]>(invoice)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [sortOrder, setSortOrder] = useState(sort || 'daily');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const handleSortChange = (event: any) => {
    const newSort = event.target.value;
    setSortOrder(newSort);
    const params = new URLSearchParams(window.location.search);
    if (newSort) {
      params.set('sort', newSort);
    }
    window.location.search = params.toString();
  };
      const fetchInvoices = async () => {
        const { data, error } = await supabase.rpc('get_summary_data_by_date_range', {
          start_date: startDate,
          end_date: endDate,
        });

        if (error) {
          console.error('Error fetching filtered invoices:', error);
        } else {
          // setInvoices(data ||invoice);
          console.log(data,"dat")
        }
      };

  const handleUploadExcel = async (data: { invoice: Invoice; orders: any[]; items: any[] }) => {
    try {
      // Insert invoice
      const { error: invoiceError } = await supabase.from("invoices").insert(data.invoice)
      console.log("invoiceError", invoiceError)
      if (invoiceError) throw invoiceError

      // Insert orders
      const { error: ordersError } = await supabase.from("orders").insert(data.orders)
      console.log("ordersError", ordersError)
      if (ordersError) throw ordersError

      // Insert order items
      const { error: itemsError } = await supabase.from("order_items").insert(data.items)
      console.log("itemsError", itemsError)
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
      console.log("statusError", statusError)
      if (statusError) throw statusError

      // Refresh dashboard data
      // fetchDashboardData()
      window.location.reload()
    } catch (error) {
      console.error("Error uploading Excel data:", error)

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
              {user?.role !== 'viewer' && <Stack direction="row" spacing={2}>
                <FormControl sx={{ flex: 1 }} >
                  <InputLabel>Date Fillter</InputLabel>
                  <Select value={sortOrder} onChange={handleSortChange} label="Sort by">
                    <MenuItem value="daily">Daily</MenuItem>
                    <MenuItem value="weekly">Weekly</MenuItem>
                    <MenuItem value="monthly">Mounthly</MenuItem>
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
              </Stack>}
            </Box>
          </Grid>
          {user?.role !== 'viewer' && <Grid size={{ xs: 12 }}>
            <SummaryCards summary={summary} />
          </Grid>}
          <Grid size={{ xs: 12 }}>
            <Typography variant="h5" sx={{ mt: 4, mb: 2 }}>
              Recent Invoices
            </Typography>

            <InvoiceTable invoices={invoices} />
          </Grid>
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
