"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Grid,
  Paper,
  Stack,
  Typography,
  Tab,
  Tabs,
} from "@mui/material"
import { Add as AddIcon } from "@mui/icons-material"
import { toast } from "react-hot-toast"
import dayjs, { type Dayjs } from "dayjs"
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers"
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs"

import { supabase } from "@/lib/supabase"
import type { Company, User } from "@/types"
import UserTable from "@/components/users/user-table"
import UserFormDialog from "@/components/users/user-form-dialog"
import { useAuth } from "@/components/auth-provider"
import { createUserOnServer } from "@/app/app/actions/users"
import { adminResetUserPassword } from "@/app/app/actions/admin-password-reset"
import type { SupervisorDashboardData } from "./dashboard-data"
import { SupervisorReviewList } from "@/components/rider/supervisor-review-list"
import CompanyDropdown from "@/components/company-selection/company-dropdown"

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

type UsersPageProps = {
  usersData: (User & { company?: Company | null; memberships?: { company_id: string }[] })[]
  companiesData: Company[]
  dashboardData?: SupervisorDashboardData | null
  riderProfiles?: any[]
}

export default function UsersPage({ usersData, companiesData, dashboardData, riderProfiles = [] }: UsersPageProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<(User & { company?: Company | null; memberships?: { company_id: string }[] })[]>(usersData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [activeTab, setActiveTab] = useState(0)

  const fromParam = searchParams.get("from")
  const toParam = searchParams.get("to")

  const [dateFrom, setDateFrom] = useState<Dayjs | null>(fromParam ? dayjs(fromParam) : dayjs().subtract(15, "day"))
  const [dateTo, setDateTo] = useState<Dayjs | null>(toParam ? dayjs(toParam) : dayjs())

  const handleDateChange = (newFrom: Dayjs | null, newTo: Dayjs | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (newFrom) params.set("from", newFrom.format("YYYY-MM-DD"))
    else params.delete("from")
    if (newTo) params.set("to", newTo.format("YYYY-MM-DD"))
    else params.delete("to")
    router.push(`?${params.toString()}`)
  }

  const canAccessUsersPage = useMemo(() => {
    if (!currentUser) return false
    return currentUser.role === "super_admin" || currentUser.role === "admin" || currentUser.role === "supervisor"
  }, [currentUser])

  const canManageUsers = useMemo(() => {
    if (!currentUser) return false
    return currentUser.role === "admin" || currentUser.role === "super_admin"
  }, [currentUser])

  const canToggleActive = useMemo(() => {
    if (!currentUser) return false
    return currentUser.role === "supervisor" || currentUser.role === "admin" || currentUser.role === "super_admin"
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

  const showSupervisorDashboard = currentUser?.role === "supervisor" && Boolean(dashboardData)
  const timelineData = dashboardData?.activityTimeline ?? []
  const hasActivityData = timelineData.some((point) => point.total > 0)
  const topPerformer = dashboardData?.topPerformer
  const topCancelled = dashboardData?.topCancelledRider
  const topReattempt = dashboardData?.topReattemptRider

  const COMPANY_EXEMPT_ROLES: User["role"][] = ["super_admin", "supervisor", "printer", "rider"]
  const normalizeCompanyIds = (ids?: string[]) => Array.from(new Set((ids ?? []).filter(Boolean)))

  const resolveCompanyId = (payload: Partial<User>, companyIds?: string[]) => {
    if (payload.role && COMPANY_EXEMPT_ROLES.includes(payload.role)) {
      return null
    }

    const normalized = normalizeCompanyIds(companyIds)
    if (normalized.length > 0) {
      return normalized[0]
    }

    if (currentUser?.role === "super_admin") {
      return null
    }

    return currentUser?.company_id ?? null
  }

  const upsertUserCompanies = async (userId: string, companyIds: string[]) => {
    const normalizedIds = normalizeCompanyIds(companyIds)
    const { error: deleteError } = await supabase.from("user_companies").delete().eq("user_id", userId)
    if (deleteError) throw deleteError

    if (normalizedIds.length === 0) {
      return
    }

    const { error: insertError } = await supabase
      .from("user_companies")
      .insert(normalizedIds.map((company_id) => ({ user_id: userId, company_id })))

    if (insertError) throw insertError
  }

  const handleCreateUser = async (userData: Partial<User>, password?: string, companyIds?: string[]) => {
    if (!password) {
      throw new Error("Password is required")
    }

    try {
      const normalizedCompanyIds = normalizeCompanyIds(companyIds)
      const targetCompanyId = resolveCompanyId(userData, normalizedCompanyIds)

      const requiresCompany = !COMPANY_EXEMPT_ROLES.includes(userData.role ?? "user")
      if (requiresCompany && normalizedCompanyIds.length === 0) {
        throw new Error("Company is required for this role")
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

      await upsertUserCompanies(result.user.id, normalizedCompanyIds)

      toast.success("User created successfully")
      setCreateDialogOpen(false)
      router.refresh()
    } catch (err: any) {
      console.error("Error creating user:", err)
      toast.error(err.message || "Failed to create user")
      throw err
    }
  }

  const handleEditUser = async (userData: Partial<User>, password?: string, companyIds?: string[]) => {
    try {
      if (!userData.id) {
        throw new Error("User ID is required for editing")
      }
      const normalizedCompanyIds = normalizeCompanyIds(companyIds)
      const targetCompanyId = resolveCompanyId(userData, normalizedCompanyIds)

      const requiresCompany = !COMPANY_EXEMPT_ROLES.includes(userData.role ?? "user")

      if (requiresCompany && normalizedCompanyIds.length === 0) {
        throw new Error("Company is required for this role")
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

      await upsertUserCompanies(userData.id!, normalizedCompanyIds)

      if (password) {
        await handleResetPassword(userData.id!, password)
      }

      toast.success("User updated successfully")
      router.refresh()
    } catch (err: any) {
      console.error("Error updating user:", err)
      toast.error(err.message || "Failed to update user")
      throw err
    }
  }

  const handleResetPassword = async (userId: string, newPassword: string) => {
    try {
      await adminResetUserPassword(userId, newPassword)
      toast.success("Password reset successfully")
      router.refresh()
    } catch (err: any) {
      console.error("Error resetting password:", err)
      toast.error(err.message || "Failed to reset password")
      throw err
    }
  }

  const handleToggleActive = async (targetUser: User) => {
    try {
      const { error } = await supabase
        .from("users")
        .update({ active: !targetUser.active })
        .eq("id", targetUser.id)

      if (error) throw error

      toast.success(
        `Rider ${targetUser.name} is now ${targetUser.active ? "inactive" : "active"} and login ${targetUser.active ? "suspended" : "restored"
        }`,
      )
      router.refresh()
    } catch (err: any) {
      console.error("Error toggling user active state:", err)
      toast.error(err.message || "Failed to update rider status")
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
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Container maxWidth="xl">
        <Box sx={{ my: 4 }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mb: 4,
              flexWrap: "wrap",
              gap: 2,
            }}
          >
            <Typography variant="h4" component="h1" gutterBottom>
              {currentUser?.role === "supervisor" ? "Rider Management" : "User Management"}
            </Typography>
            {canManageUsers && (
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                <CompanyDropdown
                  label="Filter Company"
                  showAllOption={currentUser?.role === "super_admin"}
                  allLabel="All Companies"
                />
                <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateDialogOpen(true)}>
                  Create New User
                </Button>
              </Stack>
            )}
          </Box>

          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              {showSupervisorDashboard && (
                <Stack spacing={2} mb={4}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
                    <Typography variant="h5" component="h2">
                      Rider Performance Dashboard
                    </Typography>
                    <Stack direction="row" spacing={2}>
                      <DatePicker
                        label="From"
                        value={dateFrom}
                        onChange={(val) => {
                          setDateFrom(val)
                          handleDateChange(val, dateTo)
                        }}
                        slotProps={{ textField: { size: "small" } }}
                      />
                      <DatePicker
                        label="To"
                        value={dateTo}
                        onChange={(val) => {
                          setDateTo(val)
                          handleDateChange(dateFrom, val)
                        }}
                        slotProps={{ textField: { size: "small" } }}
                      />
                    </Stack>
                  </Box>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <Paper sx={{ p: 3, height: "100%" }}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Top Performer
                        </Typography>
                        {topPerformer ? (
                          <>
                            <Typography variant="h6" fontWeight={600}>
                              {topPerformer.name}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {formatDuration(Math.round(topPerformer.averageDeliverySeconds))} average over{" "}
                              {topPerformer.completedAssignments} completed rides
                            </Typography>
                          </>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            No completed deliveries in the selected range.
                          </Typography>
                        )}
                      </Paper>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <Paper sx={{ p: 3, height: "100%" }}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Most Cancelled
                        </Typography>
                        {topCancelled ? (
                          <>
                            <Typography variant="h6" fontWeight={600}>
                              {topCancelled.name}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {topCancelled.cancelledCount} cancelled rides
                            </Typography>
                          </>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            No cancellations recorded recently.
                          </Typography>
                        )}
                      </Paper>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <Paper sx={{ p: 3, height: "100%" }}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Most Reattempts
                        </Typography>
                        {topReattempt ? (
                          <>
                            <Typography variant="h6" fontWeight={600}>
                              {topReattempt.name}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {topReattempt.reattemptCount} reattempted deliveries
                            </Typography>
                          </>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            No reattempts detected in the selected range.
                          </Typography>
                        )}
                      </Paper>
                    </Grid>
                  </Grid>
                  <Paper>
                    <Box sx={{ p: 3 }}>
                      <Typography variant="subtitle1" gutterBottom>
                        Activity over the last {timelineData.length} days
                      </Typography>
                      {hasActivityData ? (
                        <ResponsiveContainer width="100%" height={260}>
                          <AreaChart
                            data={timelineData}
                            margin={{ top: 10, right: 24, left: 0, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="label" />
                            <YAxis allowDecimals={false} />
                            <Tooltip />
                            <Legend />
                            <Area type="monotone" dataKey="completed" stroke="#4caf50" fill="#4caf50" name="Completed" />
                            <Area type="monotone" dataKey="cancelled" stroke="#ff9800" fill="#ff9800" name="Cancelled" />
                            <Area type="monotone" dataKey="reattempt" stroke="#1976d2" fill="#1976d2" name="Reattempt" />
                          </AreaChart>
                        </ResponsiveContainer>
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          No assignments tracked in the selected time window.
                        </Typography>
                      )}
                    </Box>
                  </Paper>
                </Stack>
              )}

              {currentUser?.role === "supervisor" && (
                <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 3 }}>
                  <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)}>
                    <Tab label="Rider Management" />
                    <Tab label="Rider Approvals" />
                  </Tabs>
                </Box>
              )}

              {activeTab === 0 && (
                <UserTable
                  users={users}
                  onEditUser={handleEditUser}
                  onResetPassword={handleResetPassword}
                  onToggleActive={handleToggleActive}
                  companies={companiesData}
                  showCompanyColumn={currentUser?.role === "super_admin"}
                  currentUserRole={currentUser?.role ?? null}
                  defaultCompanyId={currentUser?.company_id ?? null}
                  canManageUsers={canManageUsers}
                  canToggleActive={canToggleActive}
                  canViewPerformance={Boolean(
                    currentUser && ["supervisor", "admin", "super_admin"].includes(currentUser.role),
                  )}
                  currentUserId={currentUser?.id}
                />
              )}

              {activeTab === 1 && currentUser?.role === "supervisor" && (
                <SupervisorReviewList profiles={riderProfiles} />
              )}
            </>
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
    </LocalizationProvider>
  )
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "Less than a minute"
  }
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = Math.round(seconds % 60)
  if (hours > 0) {
    return `${hours}h ${minutes}m`
  }
  if (minutes > 0) {
    return `${minutes}m ${secs}s`
  }
  return `${secs}s`
}
