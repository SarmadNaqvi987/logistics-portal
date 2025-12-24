"use client"

import type React from "react"

import { useEffect, useMemo, useState } from "react"
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  FormControlLabel,
  Switch,
  IconButton,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormHelperText,
  InputAdornment,
  Checkbox,
  ListItemText,
  type SelectChangeEvent,
} from "@mui/material"
import { Close as CloseIcon, Visibility, VisibilityOff } from "@mui/icons-material"
import type { Company, User } from "@/types"

interface UserFormDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (user: Partial<User>, password?: string, companyIds?: string[]) => Promise<void>
  user?: User
  isEdit?: boolean
  companies?: Company[]
  currentUserRole?: User["role"] | null
  defaultCompanyId?: string | null,
  page?: string,
}

export default function UserFormDialog({
  open,
  onClose,
  onSubmit,
  user,
  isEdit = false,
  companies = [],
  currentUserRole = null,
  defaultCompanyId = null,
  page,
}: UserFormDialogProps) {
  const [formData, setFormData] = useState<Partial<User> & { password?: string }>({
    name: user?.name || "",
    email: user?.email || "",
    role: user?.role || "user",
    active: user?.active ?? true,
    password: "",
  })
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [showPassword, setShowPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>(
    user?.memberships?.map((membership) => membership.company_id) ??
    (defaultCompanyId ? [defaultCompanyId] : []),
  )
  console.log(selectedCompanyIds, user)

  useEffect(() => {
    setFormData({
      name: user?.name || "",
      email: user?.email || "",
      role: user?.role || "user",
      active: user?.active ?? true,
      password: "",
    })
    setErrors({})
    setShowPassword(false)
    setShowNewPassword(false)
    let companyIds: string[] = []
    if (user?.memberships) {
      companyIds = user?.memberships?.map((membership) => membership.company_id)
    }
    if (user?.company_id) {
      companyIds.push(user?.company_id)
    }
    setSelectedCompanyIds(companyIds.length > 0 ? Array.from(new Set(companyIds.filter(Boolean))) : defaultCompanyId ? [defaultCompanyId] : [])
  }, [user, defaultCompanyId, isEdit])

  const availableRoles: User["role"][] = useMemo(() => {
    if (page !== "companies") {

      if (currentUserRole === "super_admin") {
        return ["super_admin", "admin", "supervisor", "printer", "user", "viewer"]
      }
      if (currentUserRole === "admin") {
        return ["admin", "user", "viewer"]
      }
    } else {
      if (currentUserRole === "super_admin") {
        return ["admin", "user", "viewer"]
      }
      if (currentUserRole === "admin") {
        return ["admin", "user", "viewer"]
      }
    }
    return []
  }, [currentUserRole])

  const COMPANY_EXEMPT_ROLES: User["role"][] = ["super_admin", "supervisor", "printer", "rider"]
  const hasMultipleCompanies = companies.length > 1
  const canChangeCompanySelection =
    (currentUserRole === "super_admin" || currentUserRole === "admin") && hasMultipleCompanies
  const companySelectDisabled = !canChangeCompanySelection

  const needsCompany = !COMPANY_EXEMPT_ROLES.includes(formData.role ?? "user")
  const showCompanySelect = companies.length > 0 && needsCompany

  const validate = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.name) {
      newErrors.name = "Name is required"
    }

    if (!formData.email) {
      newErrors.email = "Email is required"
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Email is invalid"
    }

    if (!isEdit && !formData.password) {
      newErrors.password = "Password is required"
    } else if (!isEdit && formData.password && formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters"
    }

    if (showCompanySelect && !companySelectDisabled && needsCompany && selectedCompanyIds.length === 0) {
      newErrors.company_ids = "Company is required"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData({
      ...formData,
      [name]: value,
    })

    // Clear error when field is edited
    if (errors[name]) {
      setErrors({
        ...errors,
        [name]: "",
      })
    }
  }

  const handleSwitchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      active: e.target.checked,
    })
  }

  const handleRoleChange = (e: SelectChangeEvent<string>) => {
    const newRole = e.target.value as User["role"]
    setFormData({
      ...formData,
      role: newRole,
    })

    if (COMPANY_EXEMPT_ROLES.includes(newRole)) {
      setSelectedCompanyIds([])
    }
  }

  const handleCompanyIdsChange = (e: SelectChangeEvent<string[]>) => {
    const { value } = e.target
    const companiesValue = typeof value === "string" ? value.split(",") : value
    setSelectedCompanyIds(companiesValue)
    if (errors.company_ids && companiesValue.length > 0) {
      setErrors({
        ...errors,
        company_ids: "",
      })
    }
  }

  const resetForm = () => {
    setFormData({
      name: user?.name || "",
      email: user?.email || "",
      role: user?.role || "user",
      active: user?.active ?? true,
      password: "",
    })
    setErrors({})
    setShowPassword(false)
    setShowNewPassword(false)
    setSelectedCompanyIds(user?.memberships?.map((membership) => membership.company_id) ?? (defaultCompanyId ? [defaultCompanyId] : []))
  }

  const handleSubmit = async () => {
    if (!validate()) return

    setLoading(true)

    try {
      const userData: Partial<User> = {
        name: formData.name,
        email: formData.email,
        role: formData.role,
        active: formData.active,
        company_id: needsCompany ? selectedCompanyIds[0] ?? null : null,
      }

      await onSubmit(userData, !isEdit ? formData.password : undefined, needsCompany ? selectedCompanyIds : [])
      resetForm()
      onClose()
    } catch (error) {
      console.error("Error submitting user:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {isEdit ? "Edit User" : "Create New User"}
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
      <DialogContent>
        <Grid container spacing={2} sx={{ mt: 1 }}>
          <Grid size={{ xs: 12 }} >
            <TextField
              name="name"
              label="Name"
              fullWidth
              value={formData.name}
              onChange={handleChange}
              error={!!errors.name}
              helperText={errors.name}
              required
            />
          </Grid>

          <Grid size={{ xs: 12 }}>
            <TextField
              name="email"
              label="Email"
              type="email"
              fullWidth
              value={formData.email}
              onChange={handleChange}
              error={!!errors.email}
              helperText={errors.email}
              required
              disabled={isEdit} // Email cannot be changed for existing users
            />
          </Grid>

          {!isEdit && (
            <Grid size={{ xs: 12 }}>
              <TextField
                name="password"
                label="Password"
                type={showPassword ? "text" : "password"}
                fullWidth
                value={formData.password}
                onChange={handleChange}
                error={!!errors.password}
                helperText={errors.password}
                required
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label="toggle password visibility"
                        onClick={() => setShowPassword((prev) => !prev)}
                        edge="end"
                      >
                        {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
          )}

          {isEdit && (
            <Grid size={{ xs: 12 }}>
              <TextField
                name="password"
                label="New Password (leave blank to keep current)"
                type={showNewPassword ? "text" : "password"}
                fullWidth
                value={formData.password}
                onChange={handleChange}
                error={!!errors.password}
                helperText={errors.password}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label="toggle new password visibility"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        edge="end"
                      >
                        {showNewPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
          )}

          <Grid size={{ xs: 12 }}>
            <FormControl fullWidth>
              <InputLabel>Role</InputLabel>
              <Select value={formData.role} label="Role" onChange={handleRoleChange}>
                {availableRoles.map((roleOption) => (
                  <MenuItem key={roleOption} value={roleOption}>
                    {roleOption.replace("_", " ")}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {showCompanySelect && (
            <Grid size={{ xs: 12 }}>
              <FormControl fullWidth disabled={companySelectDisabled}>
                <InputLabel>Companies</InputLabel>
                <Select
                  multiple
                  value={selectedCompanyIds}
                  label="Companies"
                  onChange={handleCompanyIdsChange}
                  renderValue={(selected) =>
                    (selected as string[])
                      .map((companyId) => companies.find((company) => company.id === companyId)?.name ?? companyId)
                      .join(", ")
                  }
                >
                  {companies.map((company) => (
                    <MenuItem key={company.id} value={company.id}>
                      <Checkbox checked={selectedCompanyIds.includes(company.id)} />
                      <ListItemText primary={company.name} />
                    </MenuItem>
                  ))}
                </Select>
                {errors.company_ids && <FormHelperText error>{errors.company_ids}</FormHelperText>}
              </FormControl>
            </Grid>
          )}

          <Grid size={{ xs: 12 }}>
            <FormControlLabel
              control={<Switch checked={formData.active} onChange={handleSwitchChange} name="active" color="primary" />}
              label="Active"
            />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} variant="contained" color="primary" disabled={loading}>
          {loading ? "Saving..." : isEdit ? "Update" : "Create"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
