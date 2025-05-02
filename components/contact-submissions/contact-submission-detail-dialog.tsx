"use client"

import type React from "react"

import { useState } from "react"
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  TextField,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  CircularProgress,
  type SelectChangeEvent,
} from "@mui/material"
import { Close as CloseIcon } from "@mui/icons-material"
import type { ContactSubmission, ContactSubmissionStatus } from "@/types"
import { formatDate } from "@/lib/utils"

interface ContactSubmissionDetailDialogProps {
  open: boolean
  onClose: () => void
  submission: ContactSubmission
  onUpdateSubmission: (id: string, status: ContactSubmissionStatus, notes: string) => Promise<void>
}

export default function ContactSubmissionDetailDialog({
  open,
  onClose,
  submission,
  onUpdateSubmission,
}: ContactSubmissionDetailDialogProps) {
  const [status, setStatus] = useState<ContactSubmissionStatus>(submission.status)
  const [notes, setNotes] = useState(submission.notes || "")
  const [loading, setLoading] = useState(false)

  const handleStatusChange = (event: SelectChangeEvent<string>) => {
    setStatus(event.target.value as ContactSubmissionStatus)
  }

  const handleNotesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setNotes(event.target.value)
  }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      await onUpdateSubmission(submission.id, status, notes)
      onClose()
    } catch (error) {
      console.error("Error updating submission:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        Contact Submission Details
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
      <DialogContent dividers>
        <Grid container spacing={3}>
          <Grid size={{xs:12,md:6}} >
            <Typography variant="subtitle2" color="text.secondary">
              Name
            </Typography>
            <Typography variant="body1" gutterBottom>
              {submission.name}
            </Typography>
          </Grid>
          <Grid size={{xs:12,md:6}}>
            <Typography variant="subtitle2" color="text.secondary">
              Email
            </Typography>
            <Typography variant="body1" gutterBottom>
              {submission.email}
            </Typography>
          </Grid>
          {submission.phone && (
            <Grid size={{xs:12,md:6}}>
              <Typography variant="subtitle2" color="text.secondary">
                Phone
              </Typography>
              <Typography variant="body1" gutterBottom>
                {submission.phone}
              </Typography>
            </Grid>
          )}
          <Grid size={{xs:12,md:6}}>
            <Typography variant="subtitle2" color="text.secondary">
              Submitted On
            </Typography>
            <Typography variant="body1" gutterBottom>
              {formatDate(submission.created_at)}
            </Typography>
          </Grid>
          <Grid size={{xs:12}}>
            <Typography variant="subtitle2" color="text.secondary">
              Message
            </Typography>
            <Box
              sx={{
                p: 2,
                mt: 1,
                mb: 3,
                bgcolor: "grey.50",
                borderRadius: 1,
                border: "1px solid",
                borderColor: "grey.200",
              }}
            >
              <Typography variant="body1" sx={{ whiteSpace: "pre-wrap" }}>
                {submission.message}
              </Typography>
            </Box>
          </Grid>

          <Grid size={{xs:12,md:6}}>
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select value={status} label="Status" onChange={handleStatusChange}>
                <MenuItem value="New">New</MenuItem>
                <MenuItem value="In Progress">In Progress</MenuItem>
                <MenuItem value="Completed">Completed</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{xs:12}}>
            <TextField
              label="Notes"
              multiline
              rows={4}
              fullWidth
              value={notes}
              onChange={handleNotesChange}
              placeholder="Add internal notes about this submission"
            />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} variant="contained" color="primary" disabled={loading}>
          {loading ? <CircularProgress size={24} /> : "Save Changes"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
