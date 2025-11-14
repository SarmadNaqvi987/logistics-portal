"use client"

import type React from "react"

import { useState } from "react"
import {
  AppBar,
  Box,
  Toolbar,
  IconButton,
  Typography,
  Menu,
  MenuItem,
  Avatar,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
} from "@mui/material"
import type { SelectChangeEvent } from "@mui/material"
import { Menu as MenuIcon } from "@mui/icons-material"
import { useAuth } from "../auth-provider"
import { useCompanySelection } from "@/components/company-selection/company-selection-context"
import { useRouter } from "next/navigation"

interface HeaderProps {
  handleDrawerToggle: () => void
}

export default function Header({ handleDrawerToggle }: HeaderProps) {
  const { user, signOut } = useAuth()
  console.log("user", user)
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const router = useRouter()
  const {
    availableCompanies,
    selectedCompanyId,
    setSelectedCompanyId,
    loading: companiesLoading,
  } = useCompanySelection()

  const showCompanySelector = user?.role === "super_admin" || user?.role === "admin"

  const handleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget)
  }

  const handleClose = () => {
    setAnchorEl(null)
  }

  const handleSignOut = async () => {
    await signOut()
    
    handleClose()
  }

  return (
    <AppBar
      position="fixed"
      color="secondary"
      sx={{
        zIndex: (theme) => theme.zIndex.drawer + 1,
      }}
    >
      <Toolbar>
        <IconButton
          color="inherit"
          aria-label="open drawer"
          edge="start"
          onClick={handleDrawerToggle}
          sx={{ mr: 2, display: { sm: "none" } }}
        >
          <MenuIcon />
        </IconButton>
        <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
          Welcom To AJN LOGISTICS
        </Typography>
        {showCompanySelector && (
          <FormControl
            sx={{
              minWidth: 220,
              mr: 2,
              backgroundColor: "#fff",
              borderRadius: 1,
            }}
            size="small"
          >
            <InputLabel id="company-select-label">Company</InputLabel>
            <Select
              labelId="company-select-label"
              value={selectedCompanyId ?? ""}
              label="Company"
              onChange={(event: SelectChangeEvent<string>) => {
                const value = event.target.value
                setSelectedCompanyId(value || null)
                router.refresh()
              }}
              disabled={companiesLoading || availableCompanies.length === 0}
              displayEmpty
            >
              {availableCompanies.length === 0 && (
                <MenuItem value="" disabled>
                  {companiesLoading ? "Loading…" : "No company"}
                </MenuItem>
              )}
              {availableCompanies.map((company) => (
                <MenuItem value={company.id} key={company.id}>
                  {company.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}

        {user && (
          <Box sx={{ display: "flex", alignItems: "center" }}>
            <Typography variant="body1" sx={{ mr: 2 }}>
              {user?.name}
            </Typography>
            <Tooltip title="Account settings">
              <IconButton
                size="large"
                aria-label="account of current user"
                aria-controls="menu-appbar"
                aria-haspopup="true"
                onClick={handleMenu}
                color="inherit"
              >
                <Avatar sx={{ width: 32, height: 32 }}>{user?.name?.charAt(0).toUpperCase()}</Avatar>
              </IconButton>
            </Tooltip>
            <Menu
              id="menu-appbar"
              anchorEl={anchorEl}
              anchorOrigin={{
                vertical: "bottom",
                horizontal: "right",
              }}
              keepMounted
              transformOrigin={{
                vertical: "top",
                horizontal: "right",
              }}
              open={Boolean(anchorEl)}
              onClose={handleClose}
            >
              <MenuItem onClick={handleSignOut}>Logout</MenuItem>
            </Menu>
          </Box>
        )}
      </Toolbar>
    </AppBar>
  )
}
