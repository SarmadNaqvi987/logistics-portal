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

import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

export default function DashboardPage() {
  const { user } = useAuth()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [dataSummary, setDataSummary] = useState<DashboardSummary|null>(null)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const fetchInvoices = async () => {
    const { data, error } = await supabase.rpc('get_summary_data_by_date_range', {
      start_date: startDate,
      end_date: endDate,
    });

    if (error) {
      console.error('Error fetching filtered invoices:', error);
    } else {
      setDataSummary(data);
      console.log(data, "dat")
    }
    const { data:invoice, error:invError } = await supabase.rpc('export_nested_invoices_with_users', {
      start_date: startDate,
      end_date: endDate,
    });
    console.log(invoice,invError)
    if(invError){
       console.error('Error fetching filtered invoices:', error);
    }else{
     setInvoices((invoice|| []).sort((a:any, b:any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()))
    }
  };


 const exportExcel = async () => {


  const workbook = XLSX.utils.book_new();

  const flatRows: any[] = [];

  invoices.forEach((invoice: any) => {
    const invoiceBase = {
      invoice_id: invoice.id,
      invoice_date: new Date(invoice.created_at).toLocaleDateString(),
      invoice_amount: invoice.total_amount,
      created_by: invoice.created_by,
      created_by_name: invoice?.createdBy?.name || ''
    };

    (invoice.orders || []).forEach((order: any) => {
      const orderBase = {
        order_id: order.id,
        order_status: order.status,
        updated_by: order.updated_by,
        updated_by_name: order?.updatedBy?.name || ''
      };

      (order.order_items || []).forEach((item: any) => {
        const itemBase = {
          item_id: item.id,
          product_name: item?.product_description || '',
          product_detail: item.product_detail,
          quantity: item.quantity,
        };

        // Get only the latest status_history entry
        const lastStatus = item.status_history?.[item.status_history.length - 1];
        const status = lastStatus?.status || '';
        const status_date = lastStatus?.created_at
          ? new Date(lastStatus.created_at).toLocaleDateString()
          : '';
        const status_updated_by = lastStatus?.updatedBy?.name || '';

        const status_history = (item.status_history || [])
          .map((sh: any) => `${sh.status} (${sh?.updatedBy?.name || ''})`)
          .join(' | ');

        const shipper_advice = (item.shipper_advice || [])
          .map((sa: any) => `${sa.advice || ''} (${sa?.updatedBy?.name || ''})`)
          .join(' | ');

        flatRows.push({
          ...invoiceBase,
          ...orderBase,
          ...itemBase,
          status,
          status_date,
          status_updated_by,
          status_history,
          shipper_advice
        });
      });
    });
  });

  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(flatRows), 'Logistics Report');

  if (dataSummary) {
    const summaryData = Object.entries(dataSummary).map(([key, value]) => ({
      Metric: key,
      Value: value
    }));
    const summarySheet = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');
  }

  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/octet-stream' });
  saveAs(blob, `logistics_export_${Date.now()}.xlsx`);
};

  return (
    <Container maxWidth="xl">
      <Box sx={{ my: 4 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
              <Typography variant="h4" component="h1" gutterBottom>
                Data Summary
              </Typography>
              {user?.role !== 'viewer' && <Stack direction="row" spacing={2}>
                <TextField
                  label="Start Date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                  sx={{ minWidth: 140 }}
                />
                <TextField
                  label="End Date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                  sx={{ minWidth: 140 }}
                />

                <Button
                  variant="contained"
                  startIcon={<CloudUploadIcon />}
                  onClick={() => fetchInvoices()}
                  sx={{ mr: 2 }}
                >
                  Fetch Summary
                </Button>
                <Button
                  variant="outlined"
                  onClick={exportExcel}
                >
                  Export Excel
                </Button>
              </Stack>}
            </Box>
          </Grid>
          {dataSummary && <Grid size={{ xs: 12 }}>
            <SummaryCards summary={dataSummary} />
          </Grid>}
          <Grid size={{ xs: 12 }}>
            <Typography variant="h5" sx={{ mt: 4, mb: 2 }}>
              Invoices
            </Typography>

            <InvoiceTable invoices={invoices} />
          </Grid>
        </Grid>
      </Box>
    </Container>
  )
}
