"use client"

import type React from "react"

import { useState } from "react"
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
  Box,
  LinearProgress,
  Checkbox,
  FormControlLabel,
} from "@mui/material"
import { Close as CloseIcon, CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import {
  parseExcelFile,
  generateBatchShippingLabelsPDF,
  ExcelValidationError,
  REQUIRED_EXCEL_HEADERS,
  OPTIONAL_EXCEL_HEADERS,
} from "@/lib/utils"
import type { Invoice, Order, OrderItem } from "@/types"

interface UploadExcelDialogProps {
  open: boolean
  onClose: () => void
  onUpload: (data: { invoice: Invoice; orders: Order[]; items: OrderItem[] }) => Promise<void>
  userEmail: string
  companyId: string | null
  companyName?: string | null
  invoicePrefix?: string | null
  orderPrefix?: string | null
}

export default function UploadExcelDialog({
  open,
  onClose,
  onUpload,
  userEmail,
  companyId,
  companyName,
  invoicePrefix,
  orderPrefix,
}: UploadExcelDialogProps) {
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
//   const [generateLabels, setGenerateLabels] = useState(true)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0]

      // Check if file is an Excel file
      if (!selectedFile.name.endsWith(".xlsx") && !selectedFile.name.endsWith(".xls")) {
        setError("Please upload an Excel file (.xlsx or .xls)")
        setFile(null)
        return
      }

      setFile(selectedFile)
      setError(null)
    }
  }

  const handleUpload = async () => {
    if (!file) return
    if (!companyId) {
      setError("A company must be selected before uploading.")
      return
    }

    setLoading(true)
    setError(null)

    try {
      const data = await parseExcelFile(file, userEmail, companyId, {
        invoicePrefix,
        orderPrefix,
      })
      await onUpload(data)

    //   // Generate shipping labels if option is selected
    //   if (data.orders.length > 0) {
    //     const pdfBlob = await generateBatchShippingLabelsPDF(data.orders)

    //     // Create a download link for the PDF
    //     const url = URL.createObjectURL(pdfBlob)
    //     const link = document.createElement("a")
    //     link.href = url
    //     link.download = `shipping_labels_${data.invoice.invoice_number}.pdf`
    //     document.body.appendChild(link)
    //     link.click()
    //     document.body.removeChild(link)
    //     URL.revokeObjectURL(url)
    //   }

      onClose()
    } catch (err) {
      console.error("Error parsing Excel file:", err)
      setError(
        err instanceof ExcelValidationError
          ? err.message
          : "Failed to parse Excel file. Please check the format and try again.",
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        Upload Excel File
        <IconButton
          aria-label="close"
          onClick={onClose}
          sx={{
            position: "absolute",
            right: 8,
            top: 8,
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <Box sx={{ px: 3, mb: 1 }}>
        <Typography variant="subtitle2" color="text.secondary">
          Company: {companyName ?? "Not selected"}
        </Typography>
      </Box>
      <DialogContent>
        <Box sx={{ textAlign: "center", py: 3 }}>
          <input
            accept=".xlsx, .xls"
            style={{ display: "none" }}
            id="excel-file-upload"
            type="file"
            onChange={handleFileChange}
            disabled={loading}
          />
          <label htmlFor="excel-file-upload">
            <Button variant="outlined" component="span" startIcon={<CloudUploadIcon />} disabled={loading}>
              Select Excel File
            </Button>
          </label>

          {file && (
            <Typography variant="body1" sx={{ mt: 2 }}>
              Selected file: {file.name}
            </Typography>
          )}

          {/* <FormControlLabel
            control={
              <Checkbox
                checked={generateLabels}
                onChange={(e) => setGenerateLabels(e.target.checked)}
                name="generateLabels"
                color="primary"
              />
            }
            label="Generate shipping labels PDF"
            sx={{ mt: 2, display: "block" }}
          /> */}

          {error && (
            <Typography variant="body2" color="error" sx={{ mt: 2 }}>
              {error}
            </Typography>
          )}

          {loading && (
            <Box sx={{ width: "100%", mt: 2 }}>
              <LinearProgress />
            </Box>
          )}

          <Typography variant="body2" color='error' sx={{ mt: 3 }}>
            Required columns: {REQUIRED_EXCEL_HEADERS.join(", ")}.
            <br />
            Optional columns: {OPTIONAL_EXCEL_HEADERS.join(", ")}.
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button onClick={handleUpload} variant="contained" color="primary" disabled={!file || loading}>
          {loading ? "Uploading..." : "Upload"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
