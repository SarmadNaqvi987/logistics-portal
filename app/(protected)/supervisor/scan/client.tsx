"use client"

import { useState, useRef, useEffect, useTransition } from "react"
import {
    Box,
    Button,
    Container,
    FormControl,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Stack,
    TextField,
    Typography,
    List,
    ListItem,
    ListItemText,
    Chip,
    Alert,
} from "@mui/material"
import { QrCodeScanner as QrCodeScannerIcon } from "@mui/icons-material"
import { toast } from "react-hot-toast"
import dayjs from "dayjs"

import type { User } from "@/types"
import { claimShipmentForRider } from "@/app/app/actions/rider-assignments"

interface SupervisorScanPageProps {
    riders: User[]
}

type ScanLog = {
    id: string
    trackingId: string
    timestamp: string
    status: "success" | "error"
    message: string
}

export default function SupervisorScanPage({ riders }: SupervisorScanPageProps) {
    const [selectedRiderId, setSelectedRiderId] = useState<string>("")
    const [scanInput, setScanInput] = useState("")
    const [scanLogs, setScanLogs] = useState<ScanLog[]>([])
    const [isPending, startTransition] = useTransition()
    const inputRef = useRef<HTMLInputElement>(null)

    // Auto-focus input when rider is selected
    useEffect(() => {
        if (selectedRiderId && inputRef.current) {
            inputRef.current.focus()
        }
    }, [selectedRiderId])

    const handleScanSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault()

        if (!selectedRiderId) {
            toast.error("Please select a rider first")
            return
        }

        const payload = scanInput.trim()
        if (!payload) return

        // Clear input immediately for next scan
        setScanInput("")

        const tempId = crypto.randomUUID()
        const timestamp = dayjs().format("HH:mm:ss")

        startTransition(async () => {
            try {
                await claimShipmentForRider({
                    trackingInput: payload,
                    scheduledDate: dayjs().format("YYYY-MM-DD"),
                    riderId: selectedRiderId,
                })

                setScanLogs((prev) => [
                    {
                        id: tempId,
                        trackingId: payload,
                        timestamp,
                        status: "success",
                        message: "Added successfully",
                    },
                    ...prev,
                ])
                toast.success(`Added: ${payload}`)
            } catch (error: any) {
                setScanLogs((prev) => [
                    {
                        id: tempId,
                        trackingId: payload,
                        timestamp,
                        status: "error",
                        message: error.message || "Failed to add",
                    },
                    ...prev,
                ])
                toast.error(error.message || "Failed to add shipment")
            }
        })
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            handleScanSubmit()
        }
    }

    return (
        <Container maxWidth="lg" sx={{ py: 4 }}>
            <Stack spacing={4}>
                <Box>
                    <Typography variant="h4" gutterBottom>
                        Scan Shipments for Rider
                    </Typography>
                    <Typography variant="body1" color="text.secondary">
                        Select a rider and use the QR scanner to assign shipments to their route.
                    </Typography>
                </Box>

                <Paper sx={{ p: 3 }}>
                    <Stack spacing={3}>
                        <FormControl fullWidth>
                            <InputLabel>Select Rider</InputLabel>
                            <Select
                                value={selectedRiderId}
                                label="Select Rider"
                                onChange={(e) => setSelectedRiderId(e.target.value)}
                            >
                                {riders.map((rider) => (
                                    <MenuItem key={rider.id} value={rider.id}>
                                        {rider.name} ({rider.email})
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <Box sx={{ position: "relative" }}>
                            <TextField
                                inputRef={inputRef}
                                fullWidth
                                label="Scan QR / Tracking ID"
                                value={scanInput}
                                onChange={(e) => setScanInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                disabled={!selectedRiderId || isPending}
                                placeholder="Click here and scan..."
                                InputProps={{
                                    endAdornment: <QrCodeScannerIcon color="action" />,
                                }}
                                helperText={!selectedRiderId ? "Select a rider to enable scanning" : "Press Enter to submit"}
                            />
                        </Box>

                        <Button
                            variant="contained"
                            size="large"
                            onClick={() => handleScanSubmit()}
                            disabled={!selectedRiderId || !scanInput.trim() || isPending}
                        >
                            Add Shipment
                        </Button>
                    </Stack>
                </Paper>

                {scanLogs.length > 0 && (
                    <Box>
                        <Typography variant="h6" gutterBottom>
                            Recent Scans
                        </Typography>
                        <Paper>
                            <List>
                                {scanLogs.map((log) => (
                                    <ListItem key={log.id} divider>
                                        <ListItemText
                                            primary={
                                                <Stack direction="row" spacing={1} alignItems="center">
                                                    <Typography variant="subtitle1" fontWeight="bold">
                                                        {log.trackingId}
                                                    </Typography>
                                                    <Chip
                                                        label={log.status === "success" ? "Success" : "Failed"}
                                                        color={log.status === "success" ? "success" : "error"}
                                                        size="small"
                                                    />
                                                </Stack>
                                            }
                                            secondary={`${log.timestamp} - ${log.message}`}
                                        />
                                    </ListItem>
                                ))}
                            </List>
                        </Paper>
                    </Box>
                )}
            </Stack>
        </Container>
    )
}
