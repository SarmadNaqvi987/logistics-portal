"use client"

import { useEffect, useRef, useState } from "react"
import { Box, Typography, CircularProgress } from "@mui/material"
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode"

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
  const isStoppingRef = useRef(false)
  const lastScanTimeRef = useRef(0)
  const containerId = "qr-reader"

  useEffect(() => {
    if (!active) {
      if (scannerRef.current && scannerRef.current.isScanning && !isStoppingRef.current) {
        isStoppingRef.current = true
        scannerRef.current.stop()
          .then(() => {
            scannerRef.current = null
            isStoppingRef.current = false
          })
          .catch((err) => {
            console.error("Error stopping scanner:", err)
            isStoppingRef.current = false
          })
      }
      setStatusMessage("")
      setInitializing(false)
      setHasError(false)
      return
    }

    const startScanner = async () => {
      if (isStoppingRef.current) return // Wait for stop to finish

      setInitializing(true)
      setHasError(false)
      setStatusMessage("Starting camera…")

      try {
        const container = document.getElementById(containerId)
        if (!container) return

        if (!scannerRef.current) {
          scannerRef.current = new Html5Qrcode(containerId, {
            formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
            verbose: false,
          })
        }

        const config = {
          fps: 20,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        }

        await scannerRef.current.start(
          { facingMode: "environment" },
          config,
          (decodedText) => {
            const now = Date.now()
            if (now - lastScanTimeRef.current < 1000) {
              // Ignore scans within 1 second of each other
              return
            }
            lastScanTimeRef.current = now
            onScan(decodedText)
          },
          () => {
            // Success call for each frame
          }
        )

        setInitializing(false)
        setStatusMessage("Point camera at QR code")
      } catch (err: any) {
        if (err?.message?.includes("already under transition")) {
          // Silent ignore for transition errors during startup/shutdown
          return
        }
        console.error("QR Scanner catch error:", err)
        setInitializing(false)
        setHasError(true)
        const message = err?.message || "Camera access denied or unavailable."
        setStatusMessage(message)
        onError?.(message)
      }
    }

    const timeout = setTimeout(startScanner, 100)

    return () => {
      clearTimeout(timeout)
      if (scannerRef.current && scannerRef.current.isScanning && !isStoppingRef.current) {
        isStoppingRef.current = true
        scannerRef.current.stop()
          .then(() => {
            isStoppingRef.current = false
          })
          .catch((err) => {
            console.error("Error stopping scanner on unmount:", err)
            isStoppingRef.current = false
          })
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
