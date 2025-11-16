'use server'

import { revalidatePath } from "next/cache"
import { supabaseAdmin } from "@/lib/supabaseAdmin"

export async function archiveInvoiceAction(invoiceId: string) {
  if (!invoiceId) {
    throw new Error("Invoice ID is required")
  }

  const { error } = await supabaseAdmin.rpc("archive_invoice_data", {
    target_invoice_id: invoiceId,
  })
  
  if (error) {
    console.error("Failed to archive invoice", error)
    throw new Error(error.message)
  }

  revalidatePath("/invoices")
}



export async function restoreInvoiceAction(archiveInvoiceId: string) {
  if (!archiveInvoiceId) {
    throw new Error("Archive invoice ID is required")
  }

  const { error } = await supabaseAdmin.rpc("restore_archived_invoice", {
    archive_invoice_id: archiveInvoiceId,
  })

  if (error) {
    console.error("Failed to restore invoice", error)
    throw new Error(error.message)
  }

  revalidatePath("/invoices")
}
