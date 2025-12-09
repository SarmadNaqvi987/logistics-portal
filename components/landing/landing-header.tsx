"use client"

import type React from "react"

import { useState } from "react"
import {
  AppBar,
  Box,
  Toolbar,
  Typography,
  Button,
  Container,
  IconButton,
  Menu,
  MenuItem,
  // useMediaQuery,
  useTheme,
} from "@mui/material"
import { Menu as MenuIcon } from "@mui/icons-material"
import { useRouter } from "next/navigation"

export default function LandingHeader() {
  const [anchorElNav, setAnchorElNav] = useState<null | HTMLElement>(null)
  const router = useRouter()
  const theme = useTheme()
  // const isMobile = useMediaQuery(theme.breakpoints.down("md"), { noSsr: true })

  const handleOpenNavMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorElNav(event.currentTarget)
  }

  const handleCloseNavMenu = () => {
    setAnchorElNav(null)
  }

  const scrollToSection = (id: string) => {
    handleCloseNavMenu()
    const element = document.getElementById(id)
    if (element) {
      element.scrollIntoView({ behavior: "smooth" })
    }
  }

  return (
    <AppBar position="sticky" color="default" elevation={0} sx={{ bgcolor: "#2c2c2c", color: "white" }}>
      <Container maxWidth="xl">
        <Toolbar disableGutters>
          {/* Logo */}
          <Typography
            variant="h6"
            noWrap
            component="div"
            sx={{
              mr: 2,
              display: { xs: "none", md: "flex" },
              fontWeight: 700,
              color: "white",
              textDecoration: "none",
            }}
          >
            AJN LOGISTICS
          </Typography>

          {/* Mobile menu */}
          <Box sx={{ flexGrow: 1, display: { xs: "flex", md: "none" } }}>
            <IconButton
              size="large"
              aria-label="menu"
              aria-controls="menu-appbar"
              aria-haspopup="true"
              onClick={handleOpenNavMenu}
              color="inherit"
            >
              <MenuIcon />
            </IconButton>
            <Menu
              id="menu-appbar"
              anchorEl={anchorElNav}
              anchorOrigin={{
                vertical: "bottom",
                horizontal: "left",
              }}
              keepMounted
              transformOrigin={{
                vertical: "top",
                horizontal: "left",
              }}
              open={Boolean(anchorElNav)}
              onClose={handleCloseNavMenu}
              sx={{
                display: { xs: "block", md: "none" },
              }}
            >
              <MenuItem onClick={() => scrollToSection("about")}>
                <Typography textAlign="center">About</Typography>
              </MenuItem>
              <MenuItem onClick={() => scrollToSection("services")}>
                <Typography textAlign="center">Services</Typography>
              </MenuItem>
              <MenuItem onClick={() => scrollToSection("why-choose-us")}>
                <Typography textAlign="center">Why Choose Us</Typography>
              </MenuItem>
              <MenuItem onClick={() => scrollToSection("how-it-works")}>
                <Typography textAlign="center">How It Works</Typography>
              </MenuItem>
              <MenuItem onClick={() => scrollToSection("testimonials")}>
                <Typography textAlign="center">Testimonials</Typography>
              </MenuItem>
              <MenuItem onClick={() => scrollToSection("contact")}>
                <Typography textAlign="center">Contact</Typography>
              </MenuItem>
            </Menu>
          </Box>

          {/* Mobile logo */}
          <Typography
            variant="h6"
            noWrap
            component="div"
            sx={{
              flexGrow: 1,
              display: { xs: "flex", md: "none" },
              fontWeight: 700,
              color: "white",
              textDecoration: "none",
            }}
          >
            AJN LOGISTICS
          </Typography>

          {/* Desktop menu */}
          <Box sx={{ flexGrow: 1, display: { xs: "none", md: "flex" }, justifyContent: "center" }}>
            <Button onClick={() => scrollToSection("about")} sx={{ my: 2, color: "white", display: "block" }}>
              About
            </Button>
            <Button onClick={() => scrollToSection("services")} sx={{ my: 2, color: "white", display: "block" }}>
              Services
            </Button>
            <Button onClick={() => scrollToSection("why-choose-us")} sx={{ my: 2, color: "white", display: "block" }}>
              Why Choose Us
            </Button>
            <Button onClick={() => scrollToSection("how-it-works")} sx={{ my: 2, color: "white", display: "block" }}>
              How It Works
            </Button>
            <Button onClick={() => scrollToSection("testimonials")} sx={{ my: 2, color: "white", display: "block" }}>
              Testimonials
            </Button>
            <Button onClick={() => scrollToSection("contact")} sx={{ my: 2, color: "white", display: "block" }}>
              Contact
            </Button>
          </Box>

          {/* Login button */}
          <Box sx={{ flexGrow: 0 }}>
            <Button
              variant="contained"
              color="primary"
              onClick={() => router.push("/login")}
              sx={{
                borderRadius: 2,
                px: 3,
                bgcolor: "#e90100",
                "&:hover": {
                  bgcolor: "#c50000",
                },
              }}
            >
              Login
            </Button>
          </Box>
        </Toolbar>
      </Container>
    </AppBar>
  )
}
