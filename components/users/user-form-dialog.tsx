"use client"

import type React from "react"

import { useState } from "react"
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
  type SelectChangeEvent,
} from "@mui/material"
import { Close as CloseIcon } from "@mui/icons-material"
import type { User } from "@/types"

interface UserFormDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (user: Partial<User>, password?: string) => Promise<void>
  user?: User
  isEdit?: boolean
}

export default function UserFormDialog({ open, onClose, onSubmit, user, isEdit = false }: UserFormDialogProps) {
  const [formData, setFormData] = useState<Partial<User> & { password?: string }>({
    name: user?.name || "",
    email: user?.email || "",
    role: user?.role || "user",
    active: user?.active ?? true,
    password: "",
  })
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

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
      role: e.target.value as "admin" | "user",
    })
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
      }

      await onSubmit(userData, !isEdit ? formData.password : undefined)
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
                 <MenuItem value="viewer">Viewer</MenuItem>
                <MenuItem value="user">User</MenuItem>
                <MenuItem value="admin">Admin</MenuItem>
              </Select>
            </FormControl>
          </Grid>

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
