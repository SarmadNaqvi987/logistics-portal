"use client"
import type { ReactNode } from "react"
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
  QrCodeScanner as QrCodeScannerIcon,
} from "@mui/icons-material"
import { useAuth } from "../auth-provider"
import { ContactIcon } from "lucide-react"

const drawerWidth = 240

type MenuItemConfig = {
  text: string
  icon: ReactNode
  href: string
  allowedRoles?: string[]
  excludedRoles?: string[]
  /** Temporarily hidden from the sidebar; the route itself stays reachable. */
  hidden?: boolean
}

const SIDEBAR_MENU_ITEMS: MenuItemConfig[] = [
  {
    text: "Dashboard",
    icon: <DashboardIcon />,
    href: "/dashboard",
    allowedRoles: ["super_admin", "admin", "user", "viewer"],
  },
  {
    text: "Tracking ID",
    icon: <InvoiceIcon />,
    href: "/orders",
    allowedRoles: ["super_admin", "admin", "user", "viewer"],
  },
  {
    text: "Invoices",
    icon: <InvoiceIcon />,
    href: "/invoices",
    allowedRoles: ["super_admin", "admin", "user"],
    hidden: true,
  },
  {
    text: "Data Summary",
    icon: <InvoiceIcon />,
    href: "/data-summary",
    allowedRoles: ["super_admin", "admin", "user"],
  },
  {
    text: "Tracking ID",
    icon: <InvoiceIcon />,
    href: "/find-condignee",
    allowedRoles: ["super_admin", "admin", "user", "viewer"],
    hidden: true,
  },
  {
    text: "Printer Manifest",
    icon: <InvoiceIcon />,
    href: "/printer",
    allowedRoles: ["printer", "supervisor"],
  },
  {
    text: "Rider Approvals",
    icon: <FactCheckIcon />,
    href: "/rider-approvals",
    allowedRoles: ["supervisor"],
  },
  {
    text: "Cash Collections",
    icon: <InvoiceIcon />,
    href: "/supervisor/collections",
    allowedRoles: ["supervisor"],
  },
  {
    text: "Company Management",
    icon: <BusinessIcon />,
    href: "/companies",
    allowedRoles: ["super_admin"],
  },
  {
    text: "User Management",
    icon: <UsersIcon />,
    href: "/users",
    allowedRoles: ["super_admin", "admin"],
  },
  {
    text: "Rider Management",
    icon: <UsersIcon />,
    href: "/users",
    allowedRoles: ["supervisor"],
  },
  {
    text: "Scan Shipments",
    icon: <QrCodeScannerIcon />,
    href: "/supervisor/scan",
    allowedRoles: ["supervisor"],
  },
  {
    text: "Pending Changes",
    icon: <WorkHistory />,
    href: "/admin/pending-changes",
    allowedRoles: ["admin", "super_admin"],
    hidden: true,
  },
  {
    text: "Contact Submissions",
    icon: <ContactIcon />,
    href: "/contact-submissions",
    allowedRoles: ["admin", "super_admin"],
    hidden: true,
  },
]

const isMenuItemVisible = (role: string | undefined, item: MenuItemConfig) => {
  if (item.hidden) {
    return false
  }

  if (item.allowedRoles && (!role || !item.allowedRoles.includes(role))) {
    return false
  }

  if (item.excludedRoles && role && item.excludedRoles.includes(role)) {
    return false
  }

  return true
}

interface SidebarProps {
  mobileOpen: boolean
  handleDrawerToggle: () => void
}

export default function Sidebar({ mobileOpen, handleDrawerToggle }: SidebarProps) {
  const pathname = usePathname()
  const { user } = useAuth()

  const visibleMenuItems = SIDEBAR_MENU_ITEMS.filter((item) =>
    isMenuItemVisible(user?.role ?? undefined, item),
  )

  const drawer = (
    <div>
      <Toolbar sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", px: [1] }}>
        <IconButton onClick={handleDrawerToggle}>
          <ChevronLeftIcon />
        </IconButton>
      </Toolbar>
      <Divider />
      <List>
        {visibleMenuItems.map((item) => (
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
