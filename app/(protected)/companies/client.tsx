"use client"

import { useMemo, useState, useTransition } from "react"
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
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Select,
  Stack,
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
import { Add as AddIcon, Close as CloseIcon, PersonAdd as PersonAddIcon, Refresh as RefreshIcon } from "@mui/icons-material"
import { toast } from "react-hot-toast"

import type { Company, User } from "@/types"
import { assignCompanyAdminAction, createCompanyAction, updateCompanyStatusAction } from "@/app/app/actions/companies"

type CompaniesClientProps = {
  companies: Company[]
  users: (User & { company_id: string | null })[]
}

type AssignDialogState = {
  open: boolean
  companyId: string | null
}

export default function CompaniesClient({ companies, users }: CompaniesClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [assignDialog, setAssignDialog] = useState<AssignDialogState>({ open: false, companyId: null })

  const [companyName, setCompanyName] = useState("")
  const [shouldCreateAdmin, setShouldCreateAdmin] = useState(false)
  const [adminName, setAdminName] = useState("")
  const [adminEmail, setAdminEmail] = useState("")
  const [adminPassword, setAdminPassword] = useState("")
  const [selectedUserId, setSelectedUserId] = useState<string>("")

  const companiesById = useMemo(() => {
    const map = new Map<string, Company>()
    companies.forEach((company) => map.set(company.id, company))
    return map
  }, [companies])

  const usersByCompany = useMemo(() => {
    const map = new Map<string, User[]>()
    users.forEach((user) => {
      const key = user.company_id ?? "unassigned"
      if (!map.has(key)) {
        map.set(key, [])
      }
      map.get(key)!.push(user)
    })
    return map
  }, [users])

  const getAdminsForCompany = (companyId: string) =>
    (usersByCompany.get(companyId) || []).filter((user) => user.role === "admin")

  const clearCreateForm = () => {
    setCompanyName("")
    setShouldCreateAdmin(false)
    setAdminName("")
    setAdminEmail("")
    setAdminPassword("")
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
    startTransition(async () => {
      try {
        await updateCompanyStatusAction({ companyId, active })
        toast.success(`Company ${active ? "activated" : "deactivated"}`)
        router.refresh()
      } catch (error: any) {
        console.error(error)
        toast.error(error.message || "Failed to update company status")
      }
    })
  }

  const openAssignDialog = (companyId: string) => {
    setAssignDialog({ open: true, companyId })
    setSelectedUserId("")
  }

  const eligibleUsers = useMemo(() => {
    if (!assignDialog.companyId) return []

    const currentCompanyUsers = usersByCompany.get(assignDialog.companyId) || []
    const unassignedUsers = usersByCompany.get("unassigned") || []

    return [...currentCompanyUsers, ...unassignedUsers].filter((user) => user.role !== "super_admin")
  }, [assignDialog.companyId, usersByCompany])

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

      <TableContainer sx={{ borderRadius: 2 }}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Admins</TableCell>
              <TableCell align="right">Users</TableCell>
              <TableCell align="right">Actions</TableCell>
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
                    <FormControlLabel
                      control={
                        <Switch
                          checked={company.active}
                          onChange={(event) => handleToggleCompanyStatus(company.id, event.target.checked)}
                        />
                      }
                      label={company.active ? "Active" : "Inactive"}
                    />
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} flexWrap="wrap">
                      {admins.length === 0 ? (
                        <Chip label="No admin" color="warning" size="small" />
                      ) : (
                        admins.map((admin) => <Chip key={admin.id} label={admin.name || admin.email} size="small" />)
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell align="right">{companyUsers.length}</TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<PersonAddIcon />}
                      onClick={() => openAssignDialog(company.id)}
                    >
                      Assign Admin
                    </Button>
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
                <Grid size={{xs:12}}>
                  <TextField
                    label="Admin Name"
                    value={adminName}
                    onChange={(event) => setAdminName(event.target.value)}
                    required
                  />
                </Grid>
                <Grid size={{xs:12}}>
                  <TextField
                    label="Admin Email"
                    type="email"
                    value={adminEmail}
                    onChange={(event) => setAdminEmail(event.target.value)}
                    required
                  />
                </Grid>
                <Grid size={{xs:12}}>
                  <TextField
                    label="Temporary Password"
                    type="password"
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                    required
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
    </Box>
  )
}
