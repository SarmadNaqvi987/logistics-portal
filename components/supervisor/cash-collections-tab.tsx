"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import dayjs, { type Dayjs } from "dayjs"
import {
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Stack,
    Tab,
    Tabs,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
    Divider,
} from "@mui/material"
import { AccountBalanceWallet as WalletIcon, Refresh as RefreshIcon, Visibility as VisibilityIcon } from "@mui/icons-material"
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers"
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs"
import { toast, Toaster } from "react-hot-toast"

import {
    fetchPendingCollections,
    fetchCollectionHistory,
    fetchCollectionDetails,
    recordCashCollection,
    fetchRidersForFilter,
} from "@/app/app/actions/cash-collections"

type CashCollection = {
    id: string
    rider_id: string
    collection_date: string
    total_orders: number
    delivered_orders: number
    total_cod_amount: number
    amount_collected: number
    status: "pending" | "collected" | "partial"
    collected_by: string | null
    collected_at: string | null
    collection_notes: string | null
    company_id: string | null
    rider_name: string
    rider_email: string
}

type CollectionItem = {
    id: string
    assignment_id: string
    order_id: string
    cod_amount: number
    tracking_id: string
    tracking_number: string
    consignee_name: string
    consignee_phone: string
}

type Rider = {
    id: string
    name: string
    email: string
}

export function CashCollectionsTab() {
    const router = useRouter()
    const [activeTab, setActiveTab] = useState(0)
    const [dateFrom, setDateFrom] = useState<Dayjs | null>(dayjs().subtract(7, "days"))
    const [dateTo, setDateTo] = useState<Dayjs | null>(dayjs())
    const [selectedRider, setSelectedRider] = useState<string>("")
    const [riders, setRiders] = useState<Rider[]>([])

    const [pendingCollections, setPendingCollections] = useState<CashCollection[]>([])
    const [historyCollections, setHistoryCollections] = useState<any[]>([])
    const [isLoading, startLoadingTransition] = useTransition()

    const [collectDialogOpen, setCollectDialogOpen] = useState(false)
    const [isViewMode, setIsViewMode] = useState(false)
    const [selectedCollection, setSelectedCollection] = useState<CashCollection | null>(null)
    const [collectionItems, setCollectionItems] = useState<CollectionItem[]>([])
    const [amountInput, setAmountInput] = useState("")
    const [notesInput, setNotesInput] = useState("")
    const [isSubmitting, startSubmitTransition] = useTransition()

    const loadData = useCallback(() => {
        startLoadingTransition(async () => {
            try {
                const filters = {
                    dateFrom: dateFrom?.format("YYYY-MM-DD"),
                    dateTo: dateTo?.format("YYYY-MM-DD"),
                    riderId: selectedRider || undefined,
                }

                if (activeTab === 0) {
                    const data = await fetchPendingCollections(filters)
                    setPendingCollections(data)
                } else {
                    const data = await fetchCollectionHistory(filters)
                    setHistoryCollections(data)
                }
            } catch (error) {
                console.error("Failed to load collections:", error)
                toast.error(error instanceof Error ? error.message : "Failed to load data")
            }
        })
    }, [activeTab, dateFrom, dateTo, selectedRider])

    const loadRiders = useCallback(() => {
        fetchRidersForFilter()
            .then(setRiders)
            .catch((error) => {
                console.error("Failed to load riders:", error)
            })
    }, [])

    useEffect(() => {
        loadData()
    }, [loadData])

    useEffect(() => {
        loadRiders()
    }, [loadRiders])

    const handleCollectClick = async (collection: CashCollection) => {
        setIsViewMode(false)
        setSelectedCollection(collection)
        setAmountInput(collection.total_cod_amount.toString())
        setNotesInput("")

        try {
            const items = await fetchCollectionDetails(collection.id)
            setCollectionItems(items)
            setCollectDialogOpen(true)
        } catch (error) {
            toast.error("Failed to load collection details")
        }
    }

    const handleViewClick = async (collection: CashCollection) => {
        setIsViewMode(true)
        setSelectedCollection(collection)
        setAmountInput(collection.amount_collected.toString())
        setNotesInput(collection.collection_notes || "")

        try {
            const items = await fetchCollectionDetails(collection.id)
            setCollectionItems(items)
            setCollectDialogOpen(true)
        } catch (error) {
            toast.error("Failed to load collection details")
        }
    }

    const handleCollectSubmit = () => {
        if (!selectedCollection) return

        const amount = parseFloat(amountInput)
        if (isNaN(amount) || amount < 0) {
            toast.error("Invalid amount")
            return
        }

        startSubmitTransition(async () => {
            try {
                await recordCashCollection({
                    collectionId: selectedCollection.id,
                    amountCollected: amount,
                    notes: notesInput || undefined,
                })
                toast.success("Cash collection recorded successfully")
                setCollectDialogOpen(false)
                loadData()
            } catch (error) {
                console.error("Failed to record collection:", error)
                toast.error(error instanceof Error ? error.message : "Failed to record collection")
            }
        })
    }

    return (
        <LocalizationProvider dateAdapter={AdapterDayjs}>
            <Toaster position="top-center" />
            <Stack spacing={3}>
                <Typography variant="h4" fontWeight={600}>
                    Cash Collections
                </Typography>

                <Paper variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={2}>
                        <Typography variant="h6">Filters</Typography>
                        <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
                            <DatePicker
                                label="From Date"
                                value={dateFrom}
                                onChange={setDateFrom}
                                slotProps={{ textField: { fullWidth: true } }}
                            />
                            <DatePicker
                                label="To Date"
                                value={dateTo}
                                onChange={setDateTo}
                                slotProps={{ textField: { fullWidth: true } }}
                            />
                            <FormControl fullWidth>
                                <InputLabel>Rider</InputLabel>
                                <Select value={selectedRider} label="Rider" onChange={(e) => setSelectedRider(e.target.value)}>
                                    <MenuItem value="">All Riders</MenuItem>
                                    {riders.map((rider) => (
                                        <MenuItem key={rider.id} value={rider.id}>
                                            {rider.name}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>

                        </Stack>
                        <Button variant="outlined" startIcon={<RefreshIcon />} onClick={loadData} sx={{ flex: 1 }}>
                            Refresh
                        </Button>
                    </Stack>
                </Paper>

                <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
                    <Tabs value={activeTab} onChange={(_, newValue) => setActiveTab(newValue)}>
                        <Tab label="Pending Collections" />
                        <Tab label="Collection History" />
                    </Tabs>
                </Box>

                {activeTab === 0 && (
                    <TableContainer component={Paper} variant="outlined">
                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Date</TableCell>
                                    <TableCell>Rider Name</TableCell>
                                    <TableCell align="right">Total Orders</TableCell>
                                    <TableCell align="right">Delivered</TableCell>
                                    <TableCell align="right">Total Amount</TableCell>
                                    <TableCell align="center">Status</TableCell>
                                    <TableCell align="center">Action</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={7} align="center">
                                            Loading...
                                        </TableCell>
                                    </TableRow>
                                ) : pendingCollections.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} align="center">
                                            No pending collections
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    pendingCollections.map((collection) => (
                                        <TableRow key={collection.id}>
                                            <TableCell>{dayjs(collection.collection_date).format("DD MMM YYYY")}</TableCell>
                                            <TableCell>
                                                <Typography variant="body2" fontWeight={500}>
                                                    {collection.rider_name}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {collection.rider_email}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="right">{collection.total_orders}</TableCell>
                                            <TableCell align="right">{collection.delivered_orders}</TableCell>
                                            <TableCell align="right">PKR {collection.total_cod_amount.toLocaleString("en-PK")}</TableCell>
                                            <TableCell align="center">
                                                <Chip label={collection.status} color="warning" size="small" />
                                            </TableCell>
                                            <TableCell align="center">
                                                <Button
                                                    variant="contained"
                                                    size="small"
                                                    startIcon={<WalletIcon />}
                                                    onClick={() => handleCollectClick(collection)}
                                                >
                                                    Collect Cash
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}

                {activeTab === 1 && (
                    <TableContainer component={Paper} variant="outlined">
                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Collection Date</TableCell>
                                    <TableCell>Rider Name</TableCell>
                                    <TableCell align="right">Total Amount</TableCell>
                                    <TableCell align="right">Collected</TableCell>
                                    <TableCell>Collected By</TableCell>
                                    <TableCell>Collected At</TableCell>
                                    <TableCell align="center">Status</TableCell>
                                    <TableCell align="center">Action</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={7} align="center">
                                            Loading...
                                        </TableCell>
                                    </TableRow>
                                ) : historyCollections.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} align="center">
                                            No collection history
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    historyCollections.map((collection) => (
                                        <TableRow key={collection.id}>
                                            <TableCell>{dayjs(collection.collection_date).format("DD MMM YYYY")}</TableCell>
                                            <TableCell>{collection.rider_name}</TableCell>
                                            <TableCell align="right">PKR {collection.total_cod_amount.toLocaleString("en-PK")}</TableCell>
                                            <TableCell align="right">PKR {collection.amount_collected.toLocaleString("en-PK")}</TableCell>
                                            <TableCell>{collection.collector_name || "—"}</TableCell>
                                            <TableCell>
                                                {collection.collected_at ? dayjs(collection.collected_at).format("DD MMM YY HH:mm") : "—"}
                                            </TableCell>
                                            <TableCell align="center">
                                                <Chip
                                                    label={collection.status}
                                                    color={collection.status === "collected" ? "success" : "info"}
                                                    size="small"
                                                />
                                            </TableCell>
                                            <TableCell align="center">
                                                <Button
                                                    variant="outlined"
                                                    size="small"
                                                    startIcon={<VisibilityIcon />}
                                                    onClick={() => handleViewClick(collection)}
                                                >
                                                    View Details
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}

                <Dialog open={collectDialogOpen} onClose={() => setCollectDialogOpen(false)} maxWidth="md" fullWidth>
                    <DialogTitle>Collect Cash from {selectedCollection?.rider_name}</DialogTitle>
                    <DialogContent>
                        <Stack spacing={3} sx={{ mt: 2 }}>
                            <Card variant="outlined">
                                <CardContent>
                                    <Stack spacing={1}>
                                        <Typography variant="subtitle2" color="text.secondary">
                                            Collection Summary
                                        </Typography>
                                        <Stack direction="row" justifyContent="space-between">
                                            <Typography>Date:</Typography>
                                            <Typography fontWeight={500}>
                                                {selectedCollection && dayjs(selectedCollection.collection_date).format("DD MMM YYYY")}
                                            </Typography>
                                        </Stack>
                                        <Stack direction="row" justifyContent="space-between">
                                            <Typography>Total Orders:</Typography>
                                            <Typography fontWeight={500}>{selectedCollection?.total_orders}</Typography>
                                        </Stack>
                                        <Stack direction="row" justifyContent="space-between">
                                            <Typography>Delivered:</Typography>
                                            <Typography fontWeight={500}>{selectedCollection?.delivered_orders}</Typography>
                                        </Stack>
                                        <Stack direction="row" justifyContent="space-between">
                                            <Typography variant="h6">Total COD Amount:</Typography>
                                            <Typography variant="h6" color="primary">
                                                PKR {selectedCollection?.total_cod_amount.toLocaleString("en-PK")}
                                            </Typography>
                                        </Stack>
                                    </Stack>
                                </CardContent>
                            </Card>

                            <Typography variant="subtitle2">Orders ({collectionItems.length})</Typography>
                            <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 300 }}>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Tracking</TableCell>
                                            <TableCell>Consignee</TableCell>
                                            <TableCell align="right">COD Amount</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {collectionItems.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>{item.tracking_id || item.tracking_number}</TableCell>
                                                <TableCell>{item.consignee_name}</TableCell>
                                                <TableCell align="right">PKR {item.cod_amount.toLocaleString("en-PK")}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>

                            {isViewMode && (
                                <Stack spacing={2} sx={{ mt: 2 }}>
                                    <Divider />
                                    <Typography variant="subtitle2">Collection Details</Typography>
                                    <Stack direction="row" spacing={3}>
                                        <Box>
                                            <Typography variant="caption" color="text.secondary">
                                                Collected By
                                            </Typography>
                                            <Typography variant="body2">{selectedCollection?.collected_by || "—"}</Typography>
                                        </Box>
                                        <Box>
                                            <Typography variant="caption" color="text.secondary">
                                                Collected At
                                            </Typography>
                                            <Typography variant="body2">
                                                {selectedCollection?.collected_at
                                                    ? dayjs(selectedCollection.collected_at).format("DD MMM YYYY HH:mm")
                                                    : "—"}
                                            </Typography>
                                        </Box>
                                    </Stack>
                                </Stack>
                            )}

                            <TextField
                                label={isViewMode ? "Amount Collected" : "Amount to Collect"}
                                type="number"
                                value={amountInput}
                                onChange={(e) => setAmountInput(e.target.value)}
                                fullWidth
                                required={!isViewMode}
                                disabled={isViewMode}
                                helperText={
                                    !isViewMode
                                        ? `Maximum: PKR ${selectedCollection?.total_cod_amount.toLocaleString("en-PK")}`
                                        : null
                                }
                            />

                            <TextField
                                label="Notes"
                                value={notesInput}
                                onChange={(e) => setNotesInput(e.target.value)}
                                multiline
                                rows={3}
                                fullWidth
                                disabled={isViewMode}
                            />
                        </Stack>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setCollectDialogOpen(false)}>{isViewMode ? "Close" : "Cancel"}</Button>
                        {!isViewMode && (
                            <Button onClick={handleCollectSubmit} variant="contained" disabled={isSubmitting}>
                                {isSubmitting ? "Recording..." : "Record Collection"}
                            </Button>
                        )}
                    </DialogActions>
                </Dialog>
            </Stack>
        </LocalizationProvider>
    )
}
