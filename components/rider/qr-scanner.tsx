"use client"

import { useEffect, useRef, useState } from "react"
import { Box, Typography, CircularProgress } from "@mui/material"
import { Html5Qrcode } from "html5-qrcode"

type RiderQrScannerProps = {
  active: boolean
  onScan: (value: string) => void
  onError?: (message: string) => void
}

export function RiderQrScanner({ active, onScan, onError }: RiderQrScannerProps) {
  const [statusMessage, setStatusMessage] = useState<string>("")
  const [initializing, setInitializing] = useState(false)
  const [hasError, setHasError] = useState(false)
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const containerId = "qr-reader"

  useEffect(() => {
    if (!active) {
      if (scannerRef.current) {
        if (scannerRef.current.isScanning) {
          scannerRef.current.stop().catch((err) => console.error("Error stopping scanner:", err))
        }
        scannerRef.current = null
      }
      setStatusMessage("")
      setInitializing(false)
      setHasError(false)
      return
    }

    const startScanner = async () => {
      setInitializing(true)
      setHasError(false)
      setStatusMessage("Starting camera…")

      try {
        // Ensure container exists
        const container = document.getElementById(containerId)
        if (!container) return

        if (!scannerRef.current) {
          scannerRef.current = new Html5Qrcode(containerId)
        }

        const config = {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        }

        await scannerRef.current.start(
          { facingMode: "environment" },
          config,
          (decodedText) => {
            onScan(decodedText)
            // Optionally stop after one scan if the parent doesn't close the scanner immediately
          },
          () => {
            // Success call for each frame - nothing to do here
          }
        )

        setInitializing(false)
        setStatusMessage("Point camera at QR code")
      } catch (err: any) {
        console.error("QR Scanner catch error:", err)
        setInitializing(false)
        setHasError(true)
        const message = err?.message || "Camera access denied or unavailable."
        setStatusMessage(message)
        onError?.(message)
      }
    }

    // Small delay to ensure the container is mounted
    const timeout = setTimeout(startScanner, 100)

    return () => {
      clearTimeout(timeout)
      if (scannerRef.current) {
        if (scannerRef.current.isScanning) {
          scannerRef.current.stop().catch((err) => console.error("Error stopping scanner on unmount:", err))
        }
      }
    }
  }, [active, onScan, onError])

  return (
    <Box
      sx={{
        border: "1px dashed",
        borderColor: hasError ? "error.main" : "divider",
        borderRadius: 2,
        overflow: "hidden",
        position: "relative",
        minHeight: 280,
        backgroundColor: "black",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Box
        id={containerId}
        sx={{
          width: "100%",
          height: active ? "auto" : 0,
          "& video": {
            objectFit: "cover !important",
            width: "100% !important",
            height: "100% !important",
            borderRadius: "8px",
          },
          "& #qr-shaded-region": {
            borderWidth: "40px !important",
          }
        }}
      />

      {initializing && (
        <Box sx={{ position: "absolute", textAlign: "center", color: "white" }}>
          <CircularProgress color="inherit" size={32} sx={{ mb: 1 }} />
          <Typography variant="body2">Starting camera...</Typography>
        </Box>
      )}

      {statusMessage && !initializing && (
        <Box
          sx={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            bgcolor: hasError ? "rgba(211, 47, 47, 0.9)" : "rgba(0, 0, 0, 0.7)",
            color: "common.white",
            py: 1.5,
            px: 2,
            textAlign: "center"
          }}
        >
          <Typography variant="body2">{statusMessage}</Typography>
        </Box>
      )}
    </Box>
  )
}
