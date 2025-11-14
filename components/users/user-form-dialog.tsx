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
  type SelectChangeEvent,
} from "@mui/material"
import { Close as CloseIcon } from "@mui/icons-material"
import type { Company, User } from "@/types"

interface UserFormDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (user: Partial<User>, password?: string) => Promise<void>
  user?: User
  isEdit?: boolean
  companies?: Company[]
  currentUserRole?: User["role"] | null
  defaultCompanyId?: string | null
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
}: UserFormDialogProps) {
  const [formData, setFormData] = useState<Partial<User> & { password?: string }>({
    name: user?.name || "",
    email: user?.email || "",
    role: user?.role || "user",
    active: user?.active ?? true,
    company_id: user?.company_id ?? defaultCompanyId ?? null,
    password: "",
  })
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    setFormData({
      name: user?.name || "",
      email: user?.email || "",
      role: user?.role || "user",
      active: user?.active ?? true,
      company_id: user?.company_id ?? defaultCompanyId ?? null,
      password: "",
    })
    setErrors({})
  }, [user, defaultCompanyId, isEdit])

  const availableRoles: User["role"][] = useMemo(() => {
    const baseRoles: User["role"][] = ["viewer", "user", "supervisor", "printer", "admin"]
    if (currentUserRole === "super_admin") {
      return [...baseRoles, "super_admin"]
    }
    return baseRoles
  }, [currentUserRole])

  const showCompanySelect = companies.length > 0
  const companySelectDisabled = currentUserRole !== "super_admin"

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

    if (
      showCompanySelect &&
      !companySelectDisabled &&
      formData.role !== "super_admin" &&
      formData.role !== "supervisor" &&
      !formData.company_id
    ) {
      newErrors.company_id = "Company is required"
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
    setFormData({
      ...formData,
      role: e.target.value as User["role"],
    })
  }

  const handleCompanyChange = (e: SelectChangeEvent<string>) => {
    setFormData({
      ...formData,
      company_id: e.target.value || null,
    })

    if (errors.company_id) {
      setErrors({
        ...errors,
        company_id: "",
      })
    }
  }

  const resetForm = () => {
    setFormData({
      name: user?.name || "",
      email: user?.email || "",
      role: user?.role || "user",
      active: user?.active ?? true,
      company_id: user?.company_id ?? defaultCompanyId ?? null,
      password: "",
    })
    setErrors({})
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
        company_id:
          formData.role === "super_admin" || formData.role === "supervisor"
            ? null
            : formData.company_id ?? defaultCompanyId ?? null,
      }

      await onSubmit(userData, !isEdit ? formData.password : undefined)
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
          <Grid size={{xs:12}} >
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

          <Grid size={{xs:12}}>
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
            <Grid size={{xs:12}}>
              <TextField
                name="password"
                label="Password"
                type="password"
                fullWidth
                value={formData.password}
                onChange={handleChange}
                error={!!errors.password}
                helperText={errors.password}
                required
              />
            </Grid>
          )}

          {isEdit && (
            <Grid size={{xs:12}}>
              <TextField
                name="password"
                label="New Password (leave blank to keep current)"
                type="password"
                fullWidth
                value={formData.password}
                onChange={handleChange}
                error={!!errors.password}
                helperText={errors.password}
              />
            </Grid>
          )}

          <Grid size={{xs:12}}>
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
                <InputLabel>Company</InputLabel>
                <Select
                  value={formData.company_id ?? ""}
                  label="Company"
                  onChange={handleCompanyChange}
                  error={!!errors.company_id}
                >
                  <MenuItem value="">
                    <em>Select company</em>
                  </MenuItem>
                  {companies.map((company) => (
                    <MenuItem key={company.id} value={company.id}>
                      {company.name}
                    </MenuItem>
                  ))}
                </Select>
                {errors.company_id && <FormHelperText error>{errors.company_id}</FormHelperText>}
              </FormControl>
            </Grid>
          )}

          <Grid size={{xs:12}}>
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
