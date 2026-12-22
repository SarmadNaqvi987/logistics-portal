"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import type { ChangeEvent } from "react"
import { useRouter } from "next/navigation"

import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  CircularProgress,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material"
import {
  Add as AddIcon,
  Close as CloseIcon,
  PersonAdd as PersonAddIcon,
  Refresh as RefreshIcon,
  Visibility,
  VisibilityOff,
  Edit as EditIcon,
} from "@mui/icons-material"
import { toast } from "react-hot-toast"

import type { Company, User } from "@/types"
import { assignCompanyAdminAction, createCompanyAction, updateCompanyStatusAction, updateCompanyAction } from "@/app/app/actions/companies"
import UserFormDialog from "@/components/users/user-form-dialog"
import {
  tableActionsWideCellSx,
  tableActionsWideHeaderSx,
  tableScrollContainerSx,
} from "@/lib/table-actions"
import { createUserOnServer } from "@/app/app/actions/users"
import { supabase } from "@/lib/supabase"

type CompaniesClientProps = {
  companies: Company[]
  users: (User & { company_id: string | null })[]
}

type AssignDialogState = {
  open: boolean
  companyId: string | null
}

type CreateUserDialogState = {
  open: boolean
  companyId: string | null
}

const deriveCompanyPrefix = (name: string) => {
  const sanitized = name
    .replace(/[^A-Za-z0-9\s]/g, " ")
    .trim()
    .toUpperCase()

  if (!sanitized) {
    return ""
  }

  const parts = sanitized.split(/\s+/).filter(Boolean)
  let prefix = ""

  if (parts.length > 1) {
    for (const part of parts) {
      if (!part) continue
      prefix += part[0]
      if (prefix.length >= 3) break
    }
  } else {
    prefix = sanitized.replace(/\s+/g, "").slice(0, 3)
  }

  if (!prefix) {
    prefix = "XXX"
  }

  if (prefix.length < 3) {
    prefix = prefix.padEnd(3, "X")
  }

  return prefix.slice(0, 3)
}

const sanitizePrefixValue = (value: string) => {
  return value.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 3)
}

export default function CompaniesClient({ companies, users }: CompaniesClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)
  const [assignDialog, setAssignDialog] = useState<AssignDialogState>({ open: false, companyId: null })
  const [assignUserDialog, setAssignUserDialog] = useState<AssignDialogState>({ open: false, companyId: null })
  const [createUserDialog, setCreateUserDialog] = useState<CreateUserDialogState>({ open: false, companyId: null })

  const [companyName, setCompanyName] = useState("")
  const [invoicePrefix, setInvoicePrefix] = useState("")
  const [orderPrefix, setOrderPrefix] = useState("")
  const [invoicePrefixTouched, setInvoicePrefixTouched] = useState(false)
  const [orderPrefixTouched, setOrderPrefixTouched] = useState(false)
  const [shouldCreateAdmin, setShouldCreateAdmin] = useState(false)
  const [adminName, setAdminName] = useState("")
  const [adminEmail, setAdminEmail] = useState("")
  const [adminPassword, setAdminPassword] = useState("")
  const [showAdminPassword, setShowAdminPassword] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState<string>("")
  const [selectedUserIdForAssign, setSelectedUserIdForAssign] = useState<string>("")
  const [statusUpdatingCompanyId, setStatusUpdatingCompanyId] = useState<string | null>(null)

  const companiesById = useMemo(() => {
    const map = new Map<string, Company>()
    companies.forEach((company) => map.set(company.id, company))
    return map
  }, [companies])

  const usersByCompany = useMemo(() => {
    const map = new Map<string, User[]>()
    users.forEach((user) => {
      // Add based on primary company_id
      const primaryKey = user.company_id ?? "unassigned"
      if (!map.has(primaryKey)) {
        map.set(primaryKey, [])
      }
      map.get(primaryKey)!.push(user)

      // Add based on memberships
      if (user.memberships && user.memberships.length > 0) {
        user.memberships.forEach((membership) => {
          const key = membership.company_id
          // Avoid duplicates if primary company is same as membership (shouldn't happen ideally but good to be safe)
          if (key !== primaryKey) {
            if (!map.has(key)) {
              map.set(key, [])
            }
            // Check if user is already in the list for this key to prevent duplicates
            const list = map.get(key)!
            if (!list.some(u => u.id === user.id)) {
              list.push(user)
            }
          }
        })
      }
    })
    return map
  }, [users])

  const getAdminsForCompany = (companyId: string) =>
    (usersByCompany.get(companyId) || []).filter((user) => user.role === "admin")

  const handleInvoicePrefixInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const sanitized = sanitizePrefixValue(event.target.value)
    setInvoicePrefix(sanitized)
    setInvoicePrefixTouched(true)
  }

  const handleOrderPrefixInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const sanitized = sanitizePrefixValue(event.target.value)
    setOrderPrefix(sanitized)
    setOrderPrefixTouched(true)
  }

  useEffect(() => {
    const derivedPrefix = deriveCompanyPrefix(companyName)

    if (!invoicePrefixTouched) {
      setInvoicePrefix(derivedPrefix)
    }
  }, [companyName, invoicePrefixTouched])

  useEffect(() => {
    if (!orderPrefixTouched) {
      setOrderPrefix(invoicePrefix || deriveCompanyPrefix(companyName))
    }
  }, [companyName, invoicePrefix, orderPrefixTouched])

  const clearCreateForm = () => {
    setCompanyName("")
    setInvoicePrefix("")
    setOrderPrefix("")
    setShouldCreateAdmin(false)
    setAdminName("")
    setAdminEmail("")
    setAdminPassword("")
    setInvoicePrefixTouched(false)
    setOrderPrefixTouched(false)
    setShowAdminPassword(false)
  }

  const handleCreateCompany = () => {
    if (!companyName.trim()) {
      toast.error("Company name is required")
      return
    }

    if (shouldCreateAdmin) {
      if (!adminName.trim() || !adminEmail.trim() || !adminPassword.trim()) {
        toast.error("Admin name, email, and password are required")
        return
      }
    }

    startTransition(async () => {
      try {
        await createCompanyAction({
          name: companyName,
          invoicePrefix: invoicePrefix.trim() || null,
          orderPrefix: orderPrefix.trim() || null,
          createAdmin: shouldCreateAdmin
            ? {
              name: adminName,
              email: adminEmail,
              password: adminPassword,
            }
            : null,
        })
        toast.success("Company created successfully")
        setCreateDialogOpen(false)
        clearCreateForm()
        router.refresh()
      } catch (error: any) {
        console.error(error)
        toast.error(error.message || "Failed to create company")
      }
    })
  }

  const handleEditClick = (company: Company) => {
    setEditingCompany(company)
    setCompanyName(company.name)
    setInvoicePrefix(company.invoice_prefix || "")
    setOrderPrefix(company.order_prefix || "")
    setEditDialogOpen(true)
  }

  const handleUpdateCompany = () => {
    if (!editingCompany) return
    if (!companyName.trim()) {
      toast.error("Company name is required")
      return
    }

    startTransition(async () => {
      try {
        await updateCompanyAction({
          companyId: editingCompany.id,
          name: companyName,
          invoicePrefix: invoicePrefix.trim() || null,
          orderPrefix: orderPrefix.trim() || null,
        })
        toast.success("Company updated successfully")
        setEditDialogOpen(false)
        setEditingCompany(null)
        clearCreateForm()
        router.refresh()
      } catch (error: any) {
        console.error(error)
        toast.error(error.message || "Failed to update company")
      }
    })
  }

  const handleAssignAdmin = () => {
    if (!assignDialog.companyId || !selectedUserId) {
      toast.error("Please select a user")
      return
    }

    startTransition(async () => {
      try {
        await assignCompanyAdminAction({
          companyId: assignDialog.companyId!,
          userId: selectedUserId,
        })
        toast.success("Admin assigned successfully")
        setAssignDialog({ open: false, companyId: null })
        setSelectedUserId("")
        router.refresh()
      } catch (error: any) {
        console.error(error)
        toast.error(error.message || "Failed to assign admin")
      }
    })
  }

  const handleToggleCompanyStatus = (companyId: string, active: boolean) => {
    setStatusUpdatingCompanyId(companyId)
    startTransition(async () => {
      try {
        await updateCompanyStatusAction({ companyId, active })
        toast.success(`Company ${active ? "activated" : "deactivated"}`)
        router.refresh()
      } catch (error: any) {
        console.error(error)
        toast.error(error.message || "Failed to update company status")
      } finally {
        setStatusUpdatingCompanyId((current) => (current === companyId ? null : current))
      }
    })
  }

  const openAssignDialog = (companyId: string) => {
    setAssignDialog({ open: true, companyId })
    setSelectedUserId("")
  }

  const openCreateUserDialog = (companyId: string) => {
    setCreateUserDialog({ open: true, companyId })
  }

  const handleCreateUser = async (userData: Partial<User>, password?: string, companyIds?: string[]) => {
    if (!password) {
      throw new Error("Password is required")
    }

    if (!createUserDialog.companyId) {
      throw new Error("Company ID is missing")
    }

    startTransition(async () => {
      try {
        const result = await createUserOnServer(userData.email!, password)
        if (!result?.user?.id) {
          throw new Error("Failed to create user")
        }

        // Update user with role and company
        const { error: updateError } = await supabase
          .from("users")
          .update({
            name: userData.name,
            role: userData.role,
            active: userData.active ?? true,
            company_id: createUserDialog.companyId,
          })
          .eq("id", result.user.id)

        if (updateError) throw updateError

        // Add to user_companies if companyIds provided
        if (companyIds && companyIds.length > 0) {
          const { error: insertError } = await supabase
            .from("user_companies")
            .insert(companyIds.map((company_id) => ({ user_id: result.user.id, company_id })))

          if (insertError) throw insertError
        }

        toast.success("User created successfully")
        setCreateUserDialog({ open: false, companyId: null })
        router.refresh()
      } catch (err: any) {
        console.error("Error creating user:", err)
        toast.error(err.message || "Failed to create user")
        throw err
      }
    })
  }

  const openAssignUserDialog = (companyId: string) => {
    setAssignUserDialog({ open: true, companyId })
    setSelectedUserIdForAssign("")
  }

  const handleAssignUser = () => {
    if (!assignUserDialog.companyId || !selectedUserIdForAssign) {
      toast.error("Please select a user")
      return
    }

    startTransition(async () => {
      try {
        // Just add to user_companies table without changing role
        const { error } = await supabase
          .from("user_companies")
          .insert({
            user_id: selectedUserIdForAssign,
            company_id: assignUserDialog.companyId!,
          })

        if (error) throw error

        toast.success("User assigned to company successfully")
        setAssignUserDialog({ open: false, companyId: null })
        setSelectedUserIdForAssign("")
        router.refresh()
      } catch (err: any) {
        console.error(err)
        toast.error(err.message || "Failed to assign user")
      }
    })
  }

  const eligibleUsers = useMemo(() => {
    if (!assignDialog.companyId) return []
    // Admin assignment should only show admin role candidates
    return users.filter((user) => {
      if (user.role !== "admin") return false
      if (
        user.memberships &&
        user.memberships.some((membership) => membership.company_id === assignDialog.companyId)
      ) {
        return false
      }
      return true
    })
  }, [assignDialog.companyId, users])

  const eligibleUsersForAssign = useMemo(() => {
    if (!assignUserDialog.companyId) return []
    const allowedRoles = ["user", "viewer"]
    return users.filter((user) => {
      // Filter by allowlisted roles
      if (!allowedRoles.includes(user.role)) return false

      // Don't include users already assigned to this company
      if (user.company_id === assignUserDialog.companyId) return false
      if (
        user.memberships &&
        user.memberships.some((membership) => membership.company_id === assignUserDialog.companyId)
      ) {
        return false
      }
      return true
    })
  }, [assignUserDialog.companyId, users])

  return (
    <Box sx={{ my: 4 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
        <Typography variant="h4" component="h1">
          Companies
        </Typography>
        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={() => router.refresh()}
            disabled={isPending}
          >
            Refresh
          </Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateDialogOpen(true)}>
            Add Company
          </Button>
        </Stack>
      </Stack>

      <TableContainer sx={{ borderRadius: 2, ...tableScrollContainerSx }}>
        <Table stickyHeader sx={{ minWidth: 960 }}>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Users</TableCell>
              <TableCell align="right">Total Users</TableCell>
              <TableCell align="right" sx={tableActionsWideHeaderSx}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {companies.map((company) => {
              const admins = getAdminsForCompany(company.id)
              const companyUsers = usersByCompany.get(company.id) || []
              return (
                <TableRow hover key={company.id}>
                  <TableCell>
                    <Stack direction="column" spacing={0.5}>
                      <Typography variant="subtitle1">{company.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Created {new Date(company.created_at).toLocaleDateString()}
                      </Typography>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={company.active}
                            onChange={(event) => handleToggleCompanyStatus(company.id, event.target.checked)}
                            disabled={statusUpdatingCompanyId === company.id}
                          />
                        }
                        label={company.active ? "Active" : "Inactive"}
                      />
                      {statusUpdatingCompanyId === company.id && <CircularProgress size={16} />}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Stack direction="column" spacing={1}>
                      {companyUsers.length === 0 ? (
                        <Chip label="No users" color="default" size="small" />
                      ) : (
                        <>
                          <Stack direction="row" spacing={0.5} flexWrap="wrap">
                            <Chip
                              label={`${admins.length} Admin${admins.length !== 1 ? 's' : ''}`}
                              color="primary"
                              size="small"
                            />
                            <Chip
                              label={`${companyUsers.filter(u => u.role !== 'admin').length} Other${companyUsers.filter(u => u.role !== 'admin').length !== 1 ? 's' : ''}`}
                              color="default"
                              size="small"
                            />
                          </Stack>
                          <Typography variant="caption" color="text.secondary">
                            {companyUsers.slice(0, 3).map(u => u.name || u.email).join(', ')}
                            {companyUsers.length > 3 && ` +${companyUsers.length - 3} more`}
                          </Typography>
                        </>
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="h6">{companyUsers.length}</Typography>
                  </TableCell>
                  <TableCell align="right" sx={tableActionsWideCellSx}>
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<EditIcon />}
                        onClick={() => handleEditClick(company)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<PersonAddIcon />}
                        onClick={() => openCreateUserDialog(company.id)}
                      >
                        Create User
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<PersonAddIcon />}
                        onClick={() => openAssignUserDialog(company.id)}
                      >
                        Assign User
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<PersonAddIcon />}
                        onClick={() => openAssignDialog(company.id)}
                      >
                        Assign Admin
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          Create Company
          <IconButton
            aria-label="close"
            onClick={() => setCreateDialogOpen(false)}
            sx={{ position: "absolute", right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField
              label="Company Name"
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
              required
            />
            <TextField
              label="Invoice Prefix"
              value={invoicePrefix}
              onChange={handleInvoicePrefixInputChange}
              InputProps={{
                endAdornment: <InputAdornment position="end">-INV-000000</InputAdornment>,
              }}
              helperText="Set the first 3 characters for invoice numbers; suffix remains -INV-000000."
              inputProps={{ maxLength: 3 }}
            />
            <TextField
              label="Order Prefix"
              value={orderPrefix}
              onChange={handleOrderPrefixInputChange}
              InputProps={{
                endAdornment: <InputAdornment position="end">-ORD-000000</InputAdornment>,
              }}
              helperText="Set the first 3 characters for order numbers; suffix remains -ORD-000000."
              inputProps={{ maxLength: 3 }}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={shouldCreateAdmin}
                  onChange={(event) => setShouldCreateAdmin(event.target.checked)}
                />
              }
              label="Create an admin user for this company"
            />
            {shouldCreateAdmin && (
              <Grid container spacing={2}>
                <Grid size={{ xs: 12 }}>
                  <TextField
                    label="Admin Name"
                    value={adminName}
                    onChange={(event) => setAdminName(event.target.value)}
                    required
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <TextField
                    label="Admin Email"
                    type="email"
                    value={adminEmail}
                    onChange={(event) => setAdminEmail(event.target.value)}
                    required
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <TextField
                    label="Temporary Password"
                    type={showAdminPassword ? "text" : "password"}
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                    required
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label="toggle password visibility"
                            onClick={() => setShowAdminPassword((prev) => !prev)}
                            edge="end"
                          >
                            {showAdminPassword ? (
                              <VisibilityOff fontSize="small" />
                            ) : (
                              <Visibility fontSize="small" />
                            )}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                  />
                </Grid>
              </Grid>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleCreateCompany} variant="contained" disabled={isPending}>
            {isPending ? "Creating..." : "Create"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          Edit Company
          <IconButton
            aria-label="close"
            onClick={() => setEditDialogOpen(false)}
            sx={{ position: "absolute", right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField
              label="Company Name"
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
              required
            />
            <TextField
              label="Invoice Prefix"
              value={invoicePrefix}
              onChange={handleInvoicePrefixInputChange}
              InputProps={{
                endAdornment: <InputAdornment position="end">-INV-000000</InputAdornment>,
              }}
              helperText="Set the first 3 characters for invoice numbers; suffix remains -INV-000000."
              inputProps={{ maxLength: 3 }}
            />
            <TextField
              label="Order Prefix"
              value={orderPrefix}
              onChange={handleOrderPrefixInputChange}
              InputProps={{
                endAdornment: <InputAdornment position="end">-ORD-000000</InputAdornment>,
              }}
              helperText="Set the first 3 characters for order numbers; suffix remains -ORD-000000."
              inputProps={{ maxLength: 3 }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleUpdateCompany} variant="contained" disabled={isPending}>
            {isPending ? "Updating..." : "Update"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={assignDialog.open} onClose={() => setAssignDialog({ open: false, companyId: null })} maxWidth="sm" fullWidth>
        <DialogTitle>
          Assign Company Admin
          <IconButton
            aria-label="close"
            onClick={() => setAssignDialog({ open: false, companyId: null })}
            sx={{ position: "absolute", right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {assignDialog.companyId && (
            <Stack spacing={3} sx={{ mt: 1 }}>
              <Box>
                <Typography variant="subtitle1">Company</Typography>
                <Typography variant="body2" color="text.secondary">
                  {companiesById.get(assignDialog.companyId)?.name}
                </Typography>
              </Box>
              <Select
                value={selectedUserId}
                displayEmpty
                onChange={(event) => setSelectedUserId(event.target.value)}
                renderValue={(value) => {
                  if (!value) {
                    return <em>Select a user</em>
                  }
                  const user = users.find((candidate) => candidate.id === value)
                  return user ? `${user.name || user.email}` : value
                }}
              >
                <MenuItem value="">
                  <em>Select a user</em>
                </MenuItem>
                {eligibleUsers.length === 0 ? (
                  <MenuItem value="" disabled>
                    No eligible users available
                  </MenuItem>
                ) : (
                  eligibleUsers.map((user) => (
                    <MenuItem key={user.id} value={user.id}>
                      <Stack direction="column" spacing={0.5}>
                        <Typography variant="body1">{user.name || user.email}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {user.email}
                          {user.role && user.role !== "user" ? ` · ${user.role}` : ""}
                        </Typography>
                      </Stack>
                    </MenuItem>
                  ))
                )}
              </Select>
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Current Admins
                </Typography>
                <List dense>
                  {getAdminsForCompany(assignDialog.companyId).map((admin) => (
                    <ListItem key={admin.id}>
                      <ListItemText primary={admin.name || admin.email} secondary={admin.email} />
                    </ListItem>
                  ))}
                  {getAdminsForCompany(assignDialog.companyId).length === 0 && (
                    <ListItem>
                      <ListItemText primary="No admins assigned yet" />
                    </ListItem>
                  )}
                </List>
              </Box>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignDialog({ open: false, companyId: null })}>Cancel</Button>
          <Button onClick={handleAssignAdmin} variant="contained" disabled={isPending || !selectedUserId}>
            {isPending ? "Assigning..." : "Assign"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={assignUserDialog.open} onClose={() => setAssignUserDialog({ open: false, companyId: null })} maxWidth="sm" fullWidth>
        <DialogTitle>
          Assign User to Company
          <IconButton
            aria-label="close"
            onClick={() => setAssignUserDialog({ open: false, companyId: null })}
            sx={{ position: "absolute", right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {assignUserDialog.companyId && (
            <Stack spacing={3} sx={{ mt: 1 }}>
              <Box>
                <Typography variant="subtitle1">Company</Typography>
                <Typography variant="body2" color="text.secondary">
                  {companiesById.get(assignUserDialog.companyId)?.name}
                </Typography>
              </Box>
              <Select
                value={selectedUserIdForAssign}
                displayEmpty
                onChange={(event) => setSelectedUserIdForAssign(event.target.value)}
                renderValue={(value) => {
                  if (!value) {
                    return <em>Select a user</em>
                  }
                  const user = users.find((candidate) => candidate.id === value)
                  return user ? `${user.name || user.email}` : value
                }}
              >
                <MenuItem value="">
                  <em>Select a user</em>
                </MenuItem>
                {eligibleUsersForAssign.length === 0 ? (
                  <MenuItem value="" disabled>
                    No eligible users available
                  </MenuItem>
                ) : (
                  eligibleUsersForAssign.map((user) => (
                    <MenuItem key={user.id} value={user.id}>
                      <Stack direction="column" spacing={0.5}>
                        <Typography variant="body1">{user.name || user.email}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {user.email}
                          {user.role && user.role !== "user" ? ` · ${user.role}` : ""}
                        </Typography>
                      </Stack>
                    </MenuItem>
                  ))
                )}
              </Select>
              <Typography variant="caption" color="text.secondary">
                This will add the user to this company. Their role will remain unchanged.
              </Typography>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignUserDialog({ open: false, companyId: null })}>Cancel</Button>
          <Button onClick={handleAssignUser} variant="contained" disabled={isPending || !selectedUserIdForAssign}>
            {isPending ? "Assigning..." : "Assign"}
          </Button>
        </DialogActions>
      </Dialog>

      {createUserDialog.companyId && (
        <UserFormDialog
          open={createUserDialog.open}
          onClose={() => setCreateUserDialog({ open: false, companyId: null })}
          onSubmit={handleCreateUser}
          companies={companies}
          currentUserRole="super_admin"
          defaultCompanyId={createUserDialog.companyId}
          page={'companies'}
        />
      )}
    </Box>
  )
}
