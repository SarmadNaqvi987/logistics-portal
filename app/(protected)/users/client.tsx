"use client"

import { useEffect, useState } from "react"
import { Container, Typography, Box, CircularProgress, Button, Alert } from "@mui/material"
import { Add as AddIcon } from "@mui/icons-material"
import { supabase, supabaseAdmin } from "@/lib/supabase"
import type { User } from "@/types"
import UserTable from "@/components/users/user-table"
import UserFormDialog from "@/components/users/user-form-dialog"
import { useAuth } from "@/components/auth-provider"

export default function UsersPage({usersData}:{usersData: User[]}) {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<User[]>(usersData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  useEffect(() => {
    // Only admin users can access this page
    console.log("currentUser", currentUser)
    // setLoading(true)
    if (currentUser?.role !== "admin") {
        console.log("currentUser", currentUser)
      setError("You do not have permission to access this page")
      setLoading(false)
      return
    }

    // fetchUsers()
  }, [currentUser])

//   const fetchUsers = async () => {
    
//     try {


//     //   setUsers(data as User[])
//     } catch (error) {
//       console.error("Error fetching users:", error)
//       setError("Failed to load users. Please try again.")
//     } finally {
//       setLoading(false)
//     }
//   }

  // Update the handleCreateUser function
  const handleCreateUser = async (userData: Partial<User>, password?: string) => {
    if (!password) return

    try {
      // Create user in Supabase Auth with metadata
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email: userData.email!,
        password,
        email_confirm: true,
        user_metadata: {
          name: userData.name,
          role: userData.role || "user",
        },
      })

      if (error) throw error

      // The users table will be automatically populated by the trigger
      // But we still need to update the role and active status if they're different from defaults
      if (userData.role !== "user" || userData.active !== true) {
        const { error: updateError } = await supabase
          .from("users")
          .update({
            role: userData.role,
            active: userData.active,
          })
          .eq("id", data.user.id)

        if (updateError) throw updateError
      }

      // Refresh users
    //   fetchUsers()
    window.location.reload()
    } catch (error: any) {
      console.error("Error creating user:", error)
      throw error
    }
  }

  const handleEditUser = async (userData: Partial<User>, password?: string) => {
    try {
      // Update user in users table
      const { error: updateError } = await supabase
        .from("users")
        .update({
          name: userData.name,
          role: userData.role,
          active: userData.active,
        })
        .eq("id", userData.id)

      if (updateError) throw updateError

      // Update password if provided
      if (password) {
        const { error: passwordError } = await supabaseAdmin.auth.admin.updateUserById(userData.id!, { password })

        if (passwordError) throw passwordError
      }

      // Refresh users
      window.location.reload()
    } catch (error) {
      console.error("Error updating user:", error)
      throw error
    }
  }

  const handleResetPassword = async (userId: string) => {
    try {
      // Generate a random password
      const tempPassword = Math.random().toString(36).slice(-8)

      // Update user password
      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password: tempPassword })

      if (error) throw error

      // Show the temporary password
      alert(`Password has been reset to: ${tempPassword}`)
    } catch (error) {
      console.error("Error resetting password:", error)
      alert("Failed to reset password. Please try again.")
    }
  }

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
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
          <Typography variant="h4" component="h1" gutterBottom>
            User Management
          </Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateDialogOpen(true)}>
            Create New User
          </Button>
        </Box>

        {/* {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
            <CircularProgress />
          </Box>
        ) : ( */}
          <UserTable users={users} onEditUser={handleEditUser} onResetPassword={handleResetPassword} />
        {/* )} */}
      </Box>

      <UserFormDialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} onSubmit={handleCreateUser} />
    </Container>
  )
}
