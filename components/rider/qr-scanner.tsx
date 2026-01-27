"use client"

import { useRef } from "react"
import { Box, Typography } from "@mui/material"
import { Scanner } from "@yudiel/react-qr-scanner"
import type { IDetectedBarcode } from "@yudiel/react-qr-scanner"

type RiderQrScannerProps = {
  active: boolean
  onScan: (value: string) => void
  onError?: (message: string) => void
}

export function RiderQrScanner({ active, onScan, onError }: RiderQrScannerProps) {
  if (!active) {
    return (
      <Box
        sx={{
          height: 280,
          bgcolor: "black",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "grey.500",
          borderRadius: 2,
          border: "1px dashed",
          borderColor: "divider",
        }}
      >
        <Typography variant="body2">Camera inactive</Typography>
      </Box>
    )
  }

  const lastScanRef = useRef<{ code: string; time: number }>({ code: "", time: 0 })

  return (
    <Box
      sx={{
        borderRadius: 2,
        overflow: "hidden",
        position: "relative",
        minHeight: 280,
        backgroundColor: "black",
        // Ensure the video container fits nicely
        "& section": {
          height: "100% !important",
        },
        "& video": {
          objectFit: "cover",
        },
      }}
    >
      <Scanner
        onScan={(detectedCodes: IDetectedBarcode[]) => {
          if (detectedCodes.length > 0) {
            const code = detectedCodes[0].rawValue
            const now = Date.now()
            // Prevent duplicate scans of the same code within 2 seconds
            if (code === lastScanRef.current.code && now - lastScanRef.current.time < 2000) {
              return
            }
            lastScanRef.current = { code, time: now }
            onScan(code)
          }
        }}
        onError={(error: unknown) => {
          const msg = error instanceof Error ? error.message : "Camera error"
          // Suppress common permission/setup errors from flooding logs
          if (!msg.includes("permission")) {
            console.error("QR Scan Error:", error)
          }
          onError?.(msg)
        }}
        // 'qr_code' is the standard format string for QR codes.
        formats={['qr_code']}
        components={{
          onOff: false,
          torch: true,
          zoom: false,
          finder: true,
        }}
        constraints={{
          facingMode: "environment",
        }}
        scanDelay={100} // Fast scanning
        allowMultiple={true}
      />
    </Box>
  )
}
