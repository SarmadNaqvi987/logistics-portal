"use client"

import { useMemo, useState } from "react"
import {
  Box,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  InputAdornment,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material"
import SearchIcon from "@mui/icons-material/Search"
import { Toaster } from "react-hot-toast"
import { useRouter } from "next/navigation"

import { RiderApprovalActions } from "@/components/rider/rider-approval-actions"
import { RiderProfileDetails } from "@/components/rider/rider-profile-details"
import type { RiderProfileStatus, RiderProfileWithUser } from "@/types"

type SupervisorReviewListProps = {
  profiles: RiderProfileWithUser[]
}

type StatusFilter = RiderProfileStatus | "All"

const statusTabs: { value: StatusFilter; label: string }[] = [
  { value: "All", label: "All" },
  { value: "Pending", label: "Pending" },
  { value: "Approved", label: "Approved" },
  { value: "Rejected", label: "Rejected" },
]

export function SupervisorReviewList({ profiles }: SupervisorReviewListProps) {
  const router = useRouter()
  const [filter, setFilter] = useState<StatusFilter>("Pending")
  const [search, setSearch] = useState("")
  const [selectedProfile, setSelectedProfile] = useState<RiderProfileWithUser | null>(null)

  const filteredProfiles = useMemo(() => {
    const term = search.toLowerCase().trim()
    return profiles.filter((profile) => {
      const matchesStatus = filter === "All" ? true : profile.status === filter
      const matchesSearch =
        !term ||
        profile.name.toLowerCase().includes(term) ||
        profile.phone.toLowerCase().includes(term) ||
        profile.user?.email?.toLowerCase().includes(term)
      return matchesStatus && matchesSearch
    })
  }, [filter, profiles, search])

  const handleStatusChange = (_event: React.SyntheticEvent, newValue: StatusFilter) => {
    if (newValue !== null) {
      setFilter(newValue)
    }
  }

  const handleProfileClick = (profile: RiderProfileWithUser) => {
    setSelectedProfile(profile)
  }

  const handleDialogClose = () => {
    setSelectedProfile(null)
  }

  const handleActionCompleted = (_nextStatus: RiderProfileStatus) => {
    router.refresh()
    setSelectedProfile(null)
  }

  return (
    <>
      <Toaster position="top-right" />
      <Paper>
        <Stack spacing={2} sx={{ p: 3 }}>
          <Tabs value={filter} onChange={handleStatusChange} variant="scrollable" allowScrollButtonsMobile>
            {statusTabs.map((tab) => (
              <Tab key={tab.value} label={tab.label} value={tab.value} />
            ))}
          </Tabs>

          <TextField
            placeholder="Search riders by name, phone, or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Submitted</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredProfiles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <EmptyState filter={filter} />
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredProfiles.map((profile) => (
                    <TableRow
                      hover
                      key={profile.id}
                      sx={{ cursor: "pointer" }}
                      onClick={() => handleProfileClick(profile)}
                    >
                      <TableCell>{profile.name}</TableCell>
                      <TableCell>{profile.user?.email ?? "—"}</TableCell>
                      <TableCell>{profile.phone}</TableCell>
                      <TableCell>
                        <ProfileStatusChip status={profile.status} />
                      </TableCell>
                      <TableCell>{formatDate(profile.submitted_at)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </Paper>

      <Dialog open={Boolean(selectedProfile)} onClose={handleDialogClose} maxWidth="md" fullWidth>
        {selectedProfile && (
          <>
            <DialogTitle>{selectedProfile.name}</DialogTitle>
            <DialogContent dividers>
              <Stack spacing={4}>
                <RiderProfileDetails profile={selectedProfile} />

                <Stack spacing={1}>
                  <Typography variant="subtitle1" fontWeight={600}>
                    Approval Actions
                  </Typography>
                  <RiderApprovalActions
                    profileId={selectedProfile.id}
                    status={selectedProfile.status}
                    onChange={handleActionCompleted}
                  />
                </Stack>
              </Stack>
            </DialogContent>
          </>
        )}
      </Dialog>
    </>
  )
}

function ProfileStatusChip({ status }: { status: RiderProfileStatus }) {
  const color =
    status === "Approved" ? "success" : status === "Rejected" ? "error" : status === "Pending" ? "warning" : "default"

  return <Chip label={status} color={color} size="small" />
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function EmptyState({ filter }: { filter: StatusFilter }) {
  return (
    <Box sx={{ py: 6, textAlign: "center" }}>
      <Typography variant="subtitle1" color="text.secondary">
        {filter === "Pending"
          ? "No riders are waiting for approval."
          : filter === "Approved"
            ? "No riders approved yet."
            : filter === "Rejected"
              ? "Rejected rider profiles will appear here."
              : "No rider profiles found."}
      </Typography>
    </Box>
  )
}
