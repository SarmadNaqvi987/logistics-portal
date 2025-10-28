"use client"
import { usePathname } from "next/navigation"
import Link from "next/link"
import {
  Box,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Divider,
  IconButton,
} from "@mui/material"
import {
  Dashboard as DashboardIcon,
  Receipt as InvoiceIcon,
  People as UsersIcon,
  ChevronLeft as ChevronLeftIcon,
  WorkHistory,
  Business as BusinessIcon,
  FactCheck as FactCheckIcon,
} from "@mui/icons-material"
import { useAuth } from "../auth-provider"
import { ContactIcon } from "lucide-react"

const drawerWidth = 240

interface SidebarProps {
  mobileOpen: boolean
  handleDrawerToggle: () => void
}

export default function Sidebar({ mobileOpen, handleDrawerToggle }: SidebarProps) {
  const pathname = usePathname()
  const { user } = useAuth()

  const menuItems = [
    { text: "Dashboard", icon: <DashboardIcon />, href: "/dashboard" },
    { text: "Invoices", icon: <InvoiceIcon />, href: "/invoices" },
  ]
  if (user?.role !== 'viewer') {
    menuItems.push({ text: "Data Summary", icon: <InvoiceIcon />, href: "/data-summary" })
     menuItems.push({ text: "Find Consignee", icon: <InvoiceIcon />, href: "/find-condignee" })
  }
  if (user && (user.role === "printer" || user.role === "supervisor" || user.role === "admin" || user.role === "super_admin")) {
    menuItems.push({ text: "Printer Manifest", icon: <InvoiceIcon />, href: "/printer" })
  }
  if (user?.role === "supervisor" || user?.role === "admin" || user?.role === "super_admin") {
    menuItems.push({ text: "Rider Approvals", icon: <FactCheckIcon />, href: "/rider-approvals" })
  }
  // Only show user management for admins
  if (user?.role === "admin" || user?.role === "super_admin") {
    if (user?.role === "super_admin") {
      menuItems.push({ text: "Companies", icon: <BusinessIcon />, href: "/companies" })
    }
    menuItems.push({ text: "User Management", icon: <UsersIcon />, href: "/users" })
    menuItems.push({ text: "Pending Changes", icon: <WorkHistory />, href: "/admin/pending-changes" })
    menuItems.push({ text: "Contact Submissions", icon: <ContactIcon />, href: "/contact-submissions" })
  }

  const drawer = (
    <div>
      <Toolbar sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", px: [1] }}>
        <IconButton onClick={handleDrawerToggle}>
          <ChevronLeftIcon />
        </IconButton>
      </Toolbar>
      <Divider />
      <List>
        {menuItems.map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton component={Link} href={item.href} selected={pathname === item.href}>
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </div>
  )

  return (
    <Box component="nav" sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}>
      {/* Mobile drawer */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={handleDrawerToggle}
        ModalProps={{
          keepMounted: true, // Better open performance on mobile
        }}
        sx={{
          display: { xs: "block", sm: "none" },
          "& .MuiDrawer-paper": { boxSizing: "border-box", width: drawerWidth },
        }}
      >
        {drawer}
      </Drawer>

      {/* Desktop drawer */}
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: "none", sm: "block" },
          "& .MuiDrawer-paper": { boxSizing: "border-box", width: drawerWidth },
        }}
        open
      >
        {drawer}
      </Drawer>
    </Box>
  )
}
