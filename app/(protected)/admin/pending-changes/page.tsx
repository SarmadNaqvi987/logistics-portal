"use client"

import { useEffect, useState } from "react"
import { Container, Typography, Box, Alert, CircularProgress } from "@mui/material"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import PendingChangesDashboard from "@/components/admin/pending-changes-dashboard"
import { User } from "@/types"

export default function PendingChangesPage() {
  const { user } = useAuth()
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const checkUserRole = async () => {
      if (!user) {
        setIsAdmin(false)
        setLoading(false)
        return
      }

      try {

        setIsAdmin(user.role === "admin")
      } catch (error) {
        console.error("Error checking user role:", error)
        setIsAdmin(false)
      } finally {
        setLoading(false)
      }
    }

    checkUserRole()
  }, [user])

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
          <CircularProgress />
        </Box>
      </Container>
    )
  }

  if (!isAdmin) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Alert severity="error">
          You don't have permission to access this page. Only administrators can view pending changes.
        </Alert>
      </Container>
    )
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Pending Changes Dashboard
      </Typography>
      <PendingChangesDashboard />
    </Container>
  )
}
