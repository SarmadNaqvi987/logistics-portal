"use client"

import { useState, useTransition } from "react"
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from "@mui/material"
import { toast } from "react-hot-toast"

import { approveRiderProfile, rejectRiderProfile } from "@/app/app/actions/riders"
import type { RiderProfileStatus } from "@/types"

type RiderApprovalActionsProps = {
  profileId: string
  status: RiderProfileStatus
  onChange?: (nextStatus: RiderProfileStatus) => void
}

export function RiderApprovalActions({ profileId, status, onChange }: RiderApprovalActionsProps) {
  const [isPending, startTransition] = useTransition()
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false)
  const [rejectionReason, setRejectionReason] = useState("")

  const handleApprove = () => {
    startTransition(async () => {
      try {
        await approveRiderProfile(profileId)
        toast.success("Rider profile approved.")
        onChange?.("Approved")
      } catch (error) {
        console.error("Approval failed:", error)
        toast.error(error instanceof Error ? error.message : "Failed to approve rider.")
      }
    })
  }

  const handleOpenReject = () => {
    setRejectionReason("")
    setRejectDialogOpen(true)
  }

  const handleCloseReject = () => {
    setRejectionReason("")
    setRejectDialogOpen(false)
  }

  const handleRejectConfirm = () => {
    if (!rejectionReason.trim()) {
      toast.error("Please provide a reason.")
      return
    }

    startTransition(async () => {
      try {
        await rejectRiderProfile(profileId, rejectionReason)
        toast.success("Rider profile rejected.")
        onChange?.("Rejected")
      } catch (error) {
        console.error("Rejection failed:", error)
        toast.error(error instanceof Error ? error.message : "Failed to reject rider.")
      } finally {
        handleCloseReject()
      }
    })
  }

  return (
    <Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <Button
          variant="contained"
          color="success"
          onClick={handleApprove}
          disabled={isPending || status === "Approved"}
        >
          {status === "Approved" ? "Approved" : "Approve Rider"}
        </Button>
        <Button variant="outlined" color="error" onClick={handleOpenReject} disabled={isPending}>
          Reject
        </Button>
      </Stack>

      <Dialog open={rejectDialogOpen} onClose={handleCloseReject} maxWidth="sm" fullWidth>
        <DialogTitle>Reject Rider Profile</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Provide a short note explaining why the profile is being rejected. The rider will see this message.
          </DialogContentText>
          <TextField
            label="Rejection reason"
            multiline
            minRows={3}
            fullWidth
            value={rejectionReason}
            onChange={(event) => setRejectionReason(event.target.value)}
            disabled={isPending}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseReject}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleRejectConfirm} disabled={isPending}>
            Reject Rider
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
