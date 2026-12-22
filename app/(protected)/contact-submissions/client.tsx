"use client"

import type React from "react"

import { useEffect, useState } from "react"
import {
  Container,
  Typography,
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  IconButton,
  Tooltip,
  CircularProgress,
  Alert,
} from "@mui/material"
import { Visibility as VisibilityIcon } from "@mui/icons-material"
import { supabase } from "@/lib/supabase"
import { formatDate } from "@/lib/utils"
import type { ContactSubmission, ContactSubmissionStatus } from "@/types"
import { useAuth } from "@/components/auth-provider"
import ContactSubmissionDetailDialog from "@/components/contact-submissions/contact-submission-detail-dialog"
import { tableActionsCellSx, tableActionsHeaderSx, tableScrollContainerSx } from "@/lib/table-actions"

export default function ContactSubmissionsPage({submissionsData}:{submissionsData: ContactSubmission[]}) {
  const { user } = useAuth()
  const [submissions, setSubmissions] = useState<ContactSubmission[]>(submissionsData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [selectedSubmission, setSelectedSubmission] = useState<ContactSubmission | null>(null)
  const [detailDialogOpen, setDetailDialogOpen] = useState(false)

  useEffect(() => {
    // Only admin users can access this page
    if (user?.role !== "admin" && user?.role !== "super_admin") {
      setError("You do not have permission to access this page")
      setLoading(false)
      return
    }
    setLoading(false)
    // fetchContactSubmissions()
  }, [user])

  // const fetchContactSubmissions = async () => {
  //   setLoading(true)
  //   try {
  //     const { data, error } = await supabase
  //       .from("contact_submissions")
  //       .select("*")
  //       .order("created_at", { ascending: false })

  //     if (error) {
  //       throw error
  //     }

  //     setSubmissions(data as ContactSubmission[])
  //   } catch (error) {
  //     console.error("Error fetching contact submissions:", error)
  //     setError("Failed to load contact submissions. Please try again.")
  //   } finally {
  //     setLoading(false)
  //   }
  // }

  const handleChangePage = (event: unknown, newPage: number) => {
    setPage(newPage)
  }

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(Number.parseInt(event.target.value, 10))
    setPage(0)
  }

  const handleViewSubmission = (submission: ContactSubmission) => {
    setSelectedSubmission(submission)
    setDetailDialogOpen(true)
  }

  const handleUpdateSubmission = async (id: string, status: ContactSubmissionStatus, notes: string) => {
    try {
      const { error } = await supabase
        .from("contact_submissions")
        .update({
          status,
          notes,
        })
        .eq("id", id)

      if (error) {
        throw error
      }

      // Update the local state
      setSubmissions((prev) =>
        prev.map((submission) =>
          submission.id === id
            ? {
                ...submission,
                status,
                notes,
                updated_at: new Date().toISOString(),
              }
            : submission,
        ),
      )
    } catch (error) {
      console.error("Error updating submission:", error)
      throw error
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "New":
        return "primary"
      case "In Progress":
        return "warning"
      case "Completed":
        return "success"
      default:
        return "default"
    }
  }

  // Apply pagination
  const displayedSubmissions = submissions.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  if (error) {
    return (
      <Container maxWidth="xl">
        <Alert severity="error" sx={{ mt: 4 }}>
          {error}
        </Alert>
      </Container>
    )
  }

  return (
    <Container maxWidth="xl">
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Contact Submissions
        </Typography>

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Paper sx={{ width: "100%", overflowX: "auto" }}>
            <TableContainer sx={{ maxHeight: 440, ...tableScrollContainerSx }}>
              <Table stickyHeader aria-label="contact submissions table">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Message</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Submitted On</TableCell>
                    <TableCell align="center" sx={tableActionsHeaderSx}>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {displayedSubmissions.map((submission) => (
                    <TableRow hover key={submission.id}>
                      <TableCell>{submission.name}</TableCell>
                      <TableCell>{submission.email}</TableCell>
                      <TableCell>
                        {submission.message.length > 50
                          ? `${submission.message.substring(0, 50)}...`
                          : submission.message}
                      </TableCell>
                      <TableCell>
                        <Chip label={submission.status} color={getStatusColor(submission.status)} size="small" />
                      </TableCell>
                      <TableCell>{formatDate(submission.created_at)}</TableCell>
                      <TableCell align="center" sx={tableActionsCellSx}>
                        <Tooltip title="View Details">
                          <IconButton size="small" onClick={() => handleViewSubmission(submission)} color="primary">
                            <VisibilityIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              rowsPerPageOptions={[5, 10, 25]}
              component="div"
              count={submissions.length}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={handleChangePage}
              onRowsPerPageChange={handleChangeRowsPerPage}
            />
          </Paper>
        )}
      </Box>

      {selectedSubmission && (
        <ContactSubmissionDetailDialog
          open={detailDialogOpen}
          onClose={() => setDetailDialogOpen(false)}
          submission={selectedSubmission}
          onUpdateSubmission={handleUpdateSubmission}
        />
      )}
    </Container>
  )
}
