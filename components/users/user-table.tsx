"use client"

import type React from "react"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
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
  Stack,
  Typography,
} from "@mui/material"
import { tableActionsWideCellSx, tableActionsWideHeaderSx, tableScrollContainerSx } from "@/lib/table-actions"
import {
  Block as BlockIcon,
  Edit as EditIcon,
  Key as KeyIcon,
  Visibility as VisibilityIcon,
} from "@mui/icons-material"
import type { Company, User } from "@/types"
import { formatDate } from "@/lib/utils"
import UserFormDialog from "./user-form-dialog"
import ResetPasswordDialog from "./reset-password-dialog"

interface UserTableProps {
  users: User[]
  onEditUser: (user: Partial<User>, password?: string, companyIds?: string[]) => Promise<void>
  onResetPassword: (userId: string, newPassword: string) => Promise<void>
  onToggleActive?: (user: User) => Promise<void>
  companies?: Company[]
  showCompanyColumn?: boolean
  currentUserRole: User["role"] | null
  defaultCompanyId?: string | null
  canManageUsers?: boolean
  canToggleActive?: boolean
  canViewPerformance?: boolean
  currentUserId?: string
}

export default function UserTable({
  users,
  onEditUser,
  onResetPassword,
  onToggleActive,
  companies = [],
  showCompanyColumn = false,
  currentUserRole,
  defaultCompanyId = null,
  canManageUsers = true,
  canToggleActive = false,
  canViewPerformance = false,
  currentUserId,
}: UserTableProps) {
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [resetPasswordDialogOpen, setResetPasswordDialogOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(false)
  const [activeToggleId, setActiveToggleId] = useState<string | null>(null)
  const companyById = useMemo(() => {
    const map = new Map<string, string>()
    companies.forEach((company) => {
      map.set(company.id, company.name)
    })
    return map
  }, [companies])

  const handleChangePage = (event: unknown, newPage: number) => {
    setPage(newPage)
  }

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(Number.parseInt(event.target.value, 10))
    setPage(0)
  }

  const handleEditClick = (user: User, userCompanies: string[]) => {
    if (!canManageUsers) return
    setSelectedUser({ ...user, memberships: userCompanies.map(c => ({ company_id: c })) })
    setEditDialogOpen(true)
  }

  const handleResetPasswordClick = (user: User) => {
    if (!canManageUsers) return
    setSelectedUser(user)
    setResetPasswordDialogOpen(true)
  }

  const handleResetPasswordSubmit = async (newPassword: string) => {
    if (!selectedUser) return
    setLoading(true)
    try {
      await onResetPassword(selectedUser.id, newPassword)
      setResetPasswordDialogOpen(false)
      setSelectedUser(null)
    } finally {
      setLoading(false)
    }
  }

  const handleToggleActiveClick = async (user: User) => {
    if (!onToggleActive) return

    setActiveToggleId(user.id)
    try {
      await onToggleActive(user)
    } finally {
      setActiveToggleId(null)
    }
  }

  const showActionsColumn = canManageUsers || canToggleActive || canViewPerformance

  const handleEditSubmit = async (userData: Partial<User>, password?: string, companyIds?: string[]) => {
    if (!selectedUser) return

    await onEditUser(
      {
        ...userData,
        id: selectedUser.id,
      },
      password,
      companyIds,
    )

    setEditDialogOpen(false)
    setSelectedUser(null)
  }

  // Apply pagination
  const displayedUsers = users.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  return (
    <>
      <Paper sx={{ width: "100%", overflowX: "auto" }}>
        <TableContainer sx={{ maxHeight: 440, ...tableScrollContainerSx }}>
          <Table stickyHeader aria-label="users table" sx={{ minWidth: 860 }}>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                {showCompanyColumn && <TableCell>Company</TableCell>}
                <TableCell>Role</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Created At</TableCell>
                {showActionsColumn && <TableCell align="center" sx={tableActionsWideHeaderSx}>Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {displayedUsers.map((user) => {
                const userCompanies = user.memberships?.map(m => m.company_id) || []
                const primaryCompanyId = user.company_id

                return (
                  <TableRow hover key={user.id}>
                    <TableCell>{user.name}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    {showCompanyColumn && (
                      <TableCell>
                        {userCompanies.length === 0 && !primaryCompanyId ? (
                          <Typography variant="body2" color="text.secondary">—</Typography>
                        ) : (
                          <Stack direction="row" spacing={0.5} flexWrap="wrap">
                            {primaryCompanyId && (
                              <Chip
                                label={user.company?.name ?? companyById.get(primaryCompanyId) ?? "Unknown"}
                                size="small"
                                color="primary"
                              />
                            )}
                            {userCompanies.filter(cId => cId !== primaryCompanyId).map(companyId => (
                              <Chip
                                key={companyId}
                                label={companyById.get(companyId) ?? "Unknown"}
                                size="small"
                                variant="outlined"
                              />
                            ))}
                          </Stack>
                        )}
                      </TableCell>
                    )}
                    <TableCell>
                      <Chip
                        label={user.role.replace("_", " ")}
                        color={user.role === "admin" || user.role === "super_admin" ? "secondary" : "default"}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={user.active ? "Active" : "Inactive"}
                        color={user.active ? "success" : "error"}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{formatDate(user.created_at)}</TableCell>
                    {showActionsColumn && (
                      <TableCell align="center" sx={tableActionsWideCellSx}>
                        {canManageUsers && (
                          <>
                            <Tooltip title="Edit User">
                              <IconButton size="small" onClick={() => handleEditClick(user, userCompanies)} color="primary">
                                <EditIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Reset Password">
                              <IconButton
                                size="small"
                                onClick={() => handleResetPasswordClick(user)}
                                color="secondary"
                                disabled={loading}
                              >
                                <KeyIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                        {canToggleActive && (
                          <Tooltip title={user.active ? "Suspend login" : "Restore login"}>
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleToggleActiveClick(user)}
                                color="error"
                                disabled={activeToggleId === user.id || user.id === currentUserId}
                              >
                                <BlockIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        )}
                        {canViewPerformance && user.role === "rider" && (
                          <Tooltip title="View Performance">
                            <IconButton
                              size="small"
                              component={Link}
                              href={`/rider-performance/${user.id}`}
                              color="info"
                            >
                              <VisibilityIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={users.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </Paper >

      {canManageUsers && selectedUser && (
        <UserFormDialog
          open={editDialogOpen}
          onClose={() => {
            setEditDialogOpen(false)
            setSelectedUser(null)
          }}
          onSubmit={handleEditSubmit}
          user={selectedUser}
          isEdit
          companies={companies}
          currentUserRole={currentUserRole}
          defaultCompanyId={defaultCompanyId ?? selectedUser.company_id ?? null}
        />
      )
      }

      {
        canManageUsers && selectedUser && (
          <ResetPasswordDialog
            open={resetPasswordDialogOpen}
            userName={selectedUser.name}
            onClose={() => {
              setResetPasswordDialogOpen(false)
              setSelectedUser(null)
            }}
            onSubmit={handleResetPasswordSubmit}
          />
        )
      }
    </>
  )
}
