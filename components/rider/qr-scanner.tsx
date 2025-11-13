"use client"

import { useEffect, useRef, useState } from "react"
import { Box, Typography } from "@mui/material"

type RiderQrScannerProps = {
  active: boolean
  onScan: (value: string) => void
  onError?: (message: string) => void
}

export function RiderQrScanner({ active, onScan, onError }: RiderQrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [statusMessage, setStatusMessage] = useState<string>("")
  const [initializing, setInitializing] = useState(false)

  useEffect(() => {
    if (!active) {
      setStatusMessage("")
      if (videoRef.current?.srcObject instanceof MediaStream) {
        videoRef.current.srcObject.getTracks().forEach((track) => track.stop())
        videoRef.current.srcObject = null
      }
      return
    }

    const hasSupport =
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      !!navigator.mediaDevices &&
      "BarcodeDetector" in window

    if (!hasSupport) {
      setStatusMessage("Camera scanning is not supported on this device. Enter the tracking ID manually.")
      onError?.("QR scanning not supported in this browser.")
      return
    }

    let isCancelled = false
    let animationFrame: number | null = null
    let stream: MediaStream | null = null
    const BarcodeDetectorCtor = (window as typeof window & { BarcodeDetector?: any }).BarcodeDetector
    const detector = BarcodeDetectorCtor ? new BarcodeDetectorCtor({ formats: ["qr_code"] }) : null

    const startScanner = async () => {
      if (!detector) return
      setInitializing(true)
      setStatusMessage("Initializing camera…")

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })

        if (!videoRef.current) return

        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setInitializing(false)
        setStatusMessage("Point the camera at the QR code.")

        const detect = async () => {
          if (isCancelled || !detector || !videoRef.current) return

          try {
            const results = await detector.detect(videoRef.current)
            const match = results.find((result) => result.rawValue)
            if (match?.rawValue) {
              onScan(match.rawValue)
              return
            }
          } catch (error) {
            console.error("QR detection error:", error)
          }

          animationFrame = requestAnimationFrame(detect)
        }

        detect()
      } catch (error) {
        console.error("Camera initialization failed:", error)
        setInitializing(false)
        setStatusMessage("Unable to access the camera. Please allow permissions or enter the tracking ID manually.")
        onError?.("Camera permission denied or unavailable.")
      }
    }

    startScanner()

    return () => {
      isCancelled = true
      if (animationFrame) cancelAnimationFrame(animationFrame)
      if (stream) stream.getTracks().forEach((track) => track.stop())
    }
  }, [active, onScan, onError])

  return (
    <Box
      sx={{
        border: "1px dashed",
        borderColor: "divider",
        borderRadius: 2,
        overflow: "hidden",
        position: "relative",
        minHeight: 220,
        backgroundColor: "black",
      }}
    >
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
        aria-label="QR scanner preview"
      />
      {statusMessage && (
        <Box
          sx={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            bgcolor: "rgba(0, 0, 0, 0.6)",
            color: "common.white",
            py: 1,
            px: 2,
          }}
        >
          <Typography variant="caption">{initializing ? "Starting camera…" : statusMessage}</Typography>
        </Box>
      )}
    </Box>
  )
}
