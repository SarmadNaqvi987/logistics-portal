"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { Container, Typography, Box, CircularProgress, Button, Alert } from "@mui/material"
import { Add as AddIcon } from "@mui/icons-material"
import { toast } from "react-hot-toast"

import { supabase, supabaseAdmin } from "@/lib/supabase"
import type { Company, User } from "@/types"
import UserTable from "@/components/users/user-table"
import UserFormDialog from "@/components/users/user-form-dialog"
import { useAuth } from "@/components/auth-provider"
import { createUserOnServer } from "@/app/app/actions/users"

type UsersPageProps = {
  usersData: (User & { company?: Company | null })[]
  companiesData: Company[]
}

export default function UsersPage({ usersData, companiesData }: UsersPageProps) {
  const router = useRouter()
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<(User & { company?: Company | null })[]>(usersData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  const canAccessUsersPage = useMemo(() => {
    if (!currentUser) return false
    return currentUser.role === "super_admin" || currentUser.role === "admin" || currentUser.role === "supervisor"
  }, [currentUser])

  const canManageUsers = useMemo(() => {
    if (!currentUser) return false
    return currentUser.role === "admin" || currentUser.role === "super_admin"
  }, [currentUser])

  useEffect(() => {
    setUsers(usersData)
  }, [usersData])

  useEffect(() => {
    if (!currentUser) return

    if (!canAccessUsersPage) {
      setError("You do not have permission to access this page")
      setLoading(false)
      return
    }

    setError(null)
    setLoading(false)
  }, [currentUser, canAccessUsersPage])

  const resolveCompanyId = (payload: Partial<User>) => {
    if (payload.role === "super_admin") {
      return null
    }

    if (currentUser?.role === "super_admin") {
      return payload.company_id ?? null
    }

    return currentUser?.company_id ?? null
  }

  const handleCreateUser = async (userData: Partial<User>, password?: string) => {
    if (!password) {
      throw new Error("Password is required")
    }

    try {
      const targetCompanyId = resolveCompanyId(userData)

      if (userData.role !== "super_admin" && !targetCompanyId) {
        throw new Error("Company is required for non super admin users")
      }

      const result = await createUserOnServer(userData.email!, password)
      if (!result?.user?.id) {
        throw new Error("Failed to create user")
      }

      const { error: updateError } = await supabase
        .from("users")
        .update({
          name: userData.name,
          role: userData.role,
          active: userData.active,
          company_id: targetCompanyId,
        })
        .eq("id", result.user.id)

      if (updateError) throw updateError

      toast.success("User created successfully")
      setCreateDialogOpen(false)
      router.refresh()
    } catch (err: any) {
      console.error("Error creating user:", err)
      toast.error(err.message || "Failed to create user")
      throw err
    }
  }

  const handleEditUser = async (userData: Partial<User>, password?: string) => {
    try {
      const targetCompanyId = resolveCompanyId(userData)

      if (userData.role !== "super_admin" && !targetCompanyId) {
        throw new Error("Company is required for non super admin users")
      }

      const { error: updateError } = await supabase
        .from("users")
        .update({
          name: userData.name,
          role: userData.role,
          active: userData.active,
          company_id: targetCompanyId,
        })
        .eq("id", userData.id)

      if (updateError) throw updateError

      if (password) {
        const { error: passwordError } = await supabaseAdmin.auth.admin.updateUserById(userData.id!, { password })
        if (passwordError) throw passwordError
      }

      toast.success("User updated successfully")
      router.refresh()
    } catch (err: any) {
      console.error("Error updating user:", err)
      toast.error(err.message || "Failed to update user")
      throw err
    }
  }

  const handleResetPassword = async (userId: string) => {
    try {
      const tempPassword = Math.random().toString(36).slice(-8)

      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password: tempPassword })

      if (error) throw error

      toast.success(`Temporary password: ${tempPassword}`)
    } catch (err: any) {
      console.error("Error resetting password:", err)
      toast.error(err.message || "Failed to reset password")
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
          {canManageUsers && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateDialogOpen(true)}>
              Create New User
            </Button>
          )}
        </Box>

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <UserTable
            users={users}
            onEditUser={handleEditUser}
            onResetPassword={handleResetPassword}
            companies={companiesData}
            showCompanyColumn={currentUser?.role === "super_admin"}
            currentUserRole={currentUser?.role ?? null}
            defaultCompanyId={currentUser?.company_id ?? null}
            canManageUsers={canManageUsers}
          />
        )}
      </Box>

      {canManageUsers && (
        <UserFormDialog
          open={createDialogOpen}
          onClose={() => setCreateDialogOpen(false)}
          onSubmit={handleCreateUser}
          companies={companiesData}
          currentUserRole={currentUser?.role ?? null}
          defaultCompanyId={currentUser?.company_id ?? null}
        />
      )}
    </Container>
  )
}
