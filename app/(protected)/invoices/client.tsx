
"use client"

import { useEffect, useState } from "react"
import { Container, Typography, Box, CircularProgress, Button } from "@mui/material"
import { CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Invoice } from "@/types"
import InvoiceTable from "@/components/invoices/invoice-table"
import UploadExcelDialog from '@/components/invoices/upload-invoice-dialog'
import { useAuth } from "@/components/auth-provider"
import { useRouter } from "next/navigation"

export default function InvoicesPage({ invoicesdata }: { invoicesdata: Invoice[] }) {
    const { user } = useAuth()
    const router = useRouter()
    const [invoices, setInvoices] = useState<Invoice[]>(invoicesdata)
    // const [loading, setLoading] = useState(true)
    const [uploadDialogOpen, setUploadDialogOpen] = useState(false)

    //   useEffect(() => {
    //     fetchInvoices()
    //   }, [])

    //   const fetchInvoices = async () => {
    //     setLoading(true)
    //     try {
    //       
    //         console.log("Invoices data:", data)
    //       if (error) {
    //         throw error
    //       }

    //       setInvoices(data as Invoice[])
    //     } catch (error) {
    //       console.error("Error fetching invoices:", error)
    //     } finally {
    //       setLoading(false)
    //     }
    //   }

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
            window.location.reload()
            // Refresh invoices
            //   fetchInvoices()
        } catch (error) {
            console.error("Error uploading Excel data:", error)
            throw error
        }
    }

    return (
        <Container maxWidth="xl">
            <Box sx={{ my: 4 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
                    <Typography variant="h4" component="h1" gutterBottom>
                        Invoices
                    </Typography>
                    {user?.role!=='viewer' && <Box>
                        <Button variant="contained" startIcon={<CloudUploadIcon />} onClick={() => setUploadDialogOpen(true)}>
                            Upload Excel
                        </Button>
                    </Box>}
                </Box>
                    <InvoiceTable invoices={invoices} />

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
