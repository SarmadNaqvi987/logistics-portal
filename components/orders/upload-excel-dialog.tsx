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
} from "@mui/material"
import { Close as CloseIcon, CloudUpload as CloudUploadIcon } from "@mui/icons-material"
import { parseExcelFile } from "@/lib/utils"

interface UploadExcelDialogProps {
  open: boolean
  onClose: () => void
  onUpload: (data: any) => Promise<void>
}

export default function UploadExcelDialog({ open, onClose, onUpload }: UploadExcelDialogProps) {
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

    setLoading(true)
    setError(null)

    try {
      const data = await parseExcelFile(file)
      await onUpload(data)
      onClose()
    } catch (err) {
      console.error("Error parsing Excel file:", err)
      setError("Failed to parse Excel file. Please check the format and try again.")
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

          <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
            The Excel file should contain columns for: Booking Date, Name, Address, Phone number, city, cod amount,
            product description, qty, weight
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
