
"use client"

import { useState } from "react"
import { Container, Typography, Box, Button } from "@mui/material"
import { CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import type { Invoice } from "@/types"
import InvoiceTable from "@/components/invoices/invoice-table"
import UploadExcelDialog from '@/components/invoices/upload-invoice-dialog'
import { useAuth } from "@/components/auth-provider"
import CompanyDropdown from "@/components/company-selection/company-dropdown"
import { useCompanySelection } from "@/components/company-selection/company-selection-context"
import ArchivedInvoicesDialog from "@/components/invoices/archived-invoices-dialog"
import { useRouter } from "next/navigation"
import { toast } from "react-hot-toast"

export default function InvoicesPage({ invoicesdata }: { invoicesdata: Invoice[] }) {
    const { user } = useAuth()
    const { selectedCompanyId, availableCompanies } = useCompanySelection()
    const router = useRouter()
    const [invoices, setInvoices] = useState<Invoice[]>(invoicesdata)
    const selectedCompany = availableCompanies.find((company) => company.id === selectedCompanyId)
    const currentCompany = selectedCompany ?? user?.company ?? null
    const selectedCompanyName = currentCompany?.name ?? null
    // const [loading, setLoading] = useState(true)
    const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
    const [archiveDialogOpen, setArchiveDialogOpen] = useState(false)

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

            // Insert invoice
            const { error: invoiceError } = await supabase.from("invoices").insert(invoicePayload)

            if (invoiceError) throw invoiceError

            // Insert orders
            const { error: ordersError } = await supabase.from("orders").insert(ordersPayload)

            if (ordersError) throw ordersError

            // Insert order items
            const { error: itemsError } = await supabase.from("order_items").insert(itemsPayload)

            if (itemsError) throw itemsError

            // Insert status history for each order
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
            toast.success("Invoice data uploaded successfully")
            setUploadDialogOpen(false)
            router.refresh()
            // Refresh invoices
            //   fetchInvoices()
        } catch (error) {
            console.error("Error uploading Excel data:", error)
            if (error instanceof Error) {
                toast.error(error.message)
            }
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
                    {user?.role !== 'viewer' && (
                        <Box display="flex" gap={2} alignItems="center">
                            <CompanyDropdown />
                            {(user?.role === 'admin' || user?.role === 'super_admin') && (
                                <Button variant="outlined" onClick={() => setArchiveDialogOpen(true)}>
                                    Archived Invoices
                                </Button>
                            )}
                            <Button variant="contained" startIcon={<CloudUploadIcon />} onClick={() => setUploadDialogOpen(true)}>
                                Upload Excel
                            </Button>
                        </Box>
                    )}
                </Box>
                <InvoiceTable invoices={invoices} />

            </Box>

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
            <ArchivedInvoicesDialog
                open={archiveDialogOpen}
                onClose={() => setArchiveDialogOpen(false)}
                onRestored={() => {
                    setArchiveDialogOpen(false)
                    router.refresh()
                }}
            />
        </Container>
    )
}
