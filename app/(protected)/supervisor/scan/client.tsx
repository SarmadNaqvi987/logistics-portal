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
import utc from "dayjs/plugin/utc"

dayjs.extend(utc)

import type { User } from "@/types"
import { claimShipmentForRider } from "@/app/app/actions/rider-assignments"
import { supabase } from "@/lib/supabase"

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
    const [todayAssignments, setTodayAssignments] = useState<any[]>([])
    const [loadingAssignments, setLoadingAssignments] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)

    // Auto-focus input when rider is selected
    useEffect(() => {
        if (selectedRiderId) {
            loadTodayAssignments(selectedRiderId)
        } else {
            setTodayAssignments([])
        }
    }, [selectedRiderId])

    // Ensure focus when rider is selected or pending state ends
    useEffect(() => {
        if (selectedRiderId && !isPending) {
            // Slight delay to ensure DOM is ready and disabled state is cleared
            setTimeout(() => {
                inputRef.current?.focus()
            }, 50)
        }
    }, [selectedRiderId, isPending])

    const loadTodayAssignments = async (riderId: string) => {
        setLoadingAssignments(true)
        const today = dayjs().utcOffset(300).format("YYYY-MM-DD")
        try {
            const { data, error } = await supabase
                .from("rider_assignments")
                .select(
                    `
                  id,
                  sequence,
                  status,
                  scheduled_date,
                  order:orders!rider_assignments_order_id_fkey (
                    tracking_id,
                    tracking_number,
                    consignee_name,
                    cod_amount
                  )
                `,
                )
                .eq("rider_id", riderId)
                .eq("scheduled_date", today)
                .order("sequence", { ascending: true })

            if (error) throw error
            setTodayAssignments(data ?? [])
        } catch (err: any) {
            console.error("Failed to load today's assignments:", err)
            toast.error(err.message || "Unable to load today's scans.")
            setTodayAssignments([])
        } finally {
            setLoadingAssignments(false)
        }
    }

    const handleScanSubmit = async (e?: React.SyntheticEvent) => {
        e?.preventDefault()

        if (!selectedRiderId) {
            toast.error("Please select a rider first")
            return
        }

        const payload = scanInput.trim()
        if (!payload) return

        // Clear input immediately for next scan
        setScanInput("")
        // Use timeout to ensure focus happens after button click/event loop
        setTimeout(() => {
            inputRef.current?.focus()
        }, 10)

        const tempId = crypto.randomUUID()
        const timestamp = dayjs().format("HH:mm:ss")

        startTransition(async () => {
            const result = await claimShipmentForRider({
                trackingInput: payload,
                scheduledDate: dayjs().utcOffset(300).format("YYYY-MM-DD"),
                riderId: selectedRiderId,
            })

            if (result.success) {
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
                loadTodayAssignments(selectedRiderId)
            } else {
                const errorMsg = result.error || "Failed to add"
                setScanLogs((prev) => [
                    {
                        id: tempId,
                        trackingId: payload,
                        timestamp,
                        status: "error",
                        message: errorMsg,
                    },
                    ...prev,
                ])
                toast.error(errorMsg)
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
                                autoFocus
                                disabled={!selectedRiderId || isPending}
                                placeholder="Click here and scan..."
                                slotProps={{
                                    input: {
                                        endAdornment: <QrCodeScannerIcon color="action" />,
                                    }
                                }}
                                helperText={!selectedRiderId ? "Select a rider to enable scanning" : "Press Enter to submit"}
                            />
                        </Box>

                        <Button
                            variant="contained"
                            size="large"
                            onClick={(e) => handleScanSubmit(e)}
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

                <Paper sx={{ p: 3 }}>
                    <Stack spacing={2}>
                        <Typography variant="h6">Today&apos;s assignments</Typography>
                        {loadingAssignments ? (
                            <Typography variant="body2" color="text.secondary">
                                Loading…
                            </Typography>
                        ) : todayAssignments.length === 0 ? (
                            <Alert severity="info">No shipments scanned today for this rider.</Alert>
                        ) : (
                            <List>
                                {todayAssignments.map((assignment) => {
                                    const tracking =
                                        assignment.order?.tracking_id ??
                                        assignment.order?.tracking_number ??
                                        "—"
                                    return (
                                        <ListItem key={assignment.id} divider>
                                            <ListItemText
                                                primary={
                                                    <Stack direction="row" spacing={1} alignItems="center">
                                                        <Typography variant="body2" fontWeight={600}>
                                                            #{assignment.sequence ?? "—"}
                                                        </Typography>
                                                        <Typography variant="body1">{tracking}</Typography>
                                                        <Chip
                                                            label={assignment.status}
                                                            size="small"
                                                            color={
                                                                assignment.status === "completed"
                                                                    ? "success"
                                                                    : assignment.status === "locked"
                                                                        ? "warning"
                                                                        : "default"
                                                            }
                                                        />
                                                    </Stack>
                                                }
                                                secondary={assignment.order?.consignee_name ?? "—"}
                                            />
                                        </ListItem>
                                    )
                                })}
                            </List>
                        )}
                    </Stack>
                </Paper>
            </Stack>
        </Container>
    )
}
