"use client"

import { useState } from "react"
import { Button, CircularProgress } from "@mui/material"
import { LocalShipping as LocalShippingIcon } from "@mui/icons-material"
import { generateBatchShippingLabelsPDF } from "@/lib/utils"
import type { Order } from "@/types"

interface GenerateLabelsButtonProps {
  orders: Order[]
  invoiceNumber: string
}

export default function GenerateLabelsButton({ orders, invoiceNumber }: GenerateLabelsButtonProps) {
  const [loading, setLoading] = useState(false)

  const handleGenerateLabels = async () => {
    if (orders.length === 0) return

    setLoading(true)
    try {
      const pdfBlob = await generateBatchShippingLabelsPDF(orders)

      // Create a download link for the PDF
      const url = URL.createObjectURL(pdfBlob)
      const link = document.createElement("a")
      link.href = url
      link.download = `shipping_labels_${invoiceNumber}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error generating shipping labels:", error)
      alert("Failed to generate shipping labels. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      variant="contained"
      color="primary"
      startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <LocalShippingIcon />}
      onClick={handleGenerateLabels}
      disabled={loading || orders.length === 0}
      sx={{ ml: 2 }}
    >
      {loading ? "Generating..." : "Generate All Shipping Labels"}
    </Button>
  )
}
