"use client"

import { useState } from "react"
import { FormControl, InputLabel, Select, MenuItem, Backdrop, CircularProgress } from "@mui/material"
import type { SelectChangeEvent } from "@mui/material"
import { useRouter } from "next/navigation"
import { useCompanySelection } from "./company-selection-context"

export default function CompanyDropdown({ label = "Company" }: { label?: string }) {
  const router = useRouter()
  const { availableCompanies, selectedCompanyId, setSelectedCompanyId, loading } = useCompanySelection()
  const [isChanging, setIsChanging] = useState(false)

  if (availableCompanies.length === 0 && loading) {
    return null
  }

  const handleChange = async (event: SelectChangeEvent<string>) => {
    const value = event.target.value
    setIsChanging(true)
    setSelectedCompanyId(value || null)
    router.replace(`${window.location.origin}${window.location.pathname}`)
    // Small delay to ensure state is updated before refresh
    setTimeout(() => {

      // The page will reload, so this won't execute, but keeping for safety
      setIsChanging(false)
    }, 500)
  }

  return (
    <>
      <FormControl
        size="small"
        sx={{
          minWidth: 180,
          backgroundColor: "#fff",
          borderRadius: 1,
          mr: { xs: 0, sm: 2 },
          mb: { xs: 1, sm: 0 },
        }}
      >
        <InputLabel id="company-dropdown-label">{label}</InputLabel>
        <Select
          labelId="company-dropdown-label"
          value={selectedCompanyId ?? ""}
          label={label}
          onChange={handleChange}
          disabled={loading || isChanging}
          displayEmpty
        >
          {availableCompanies.length === 0 ? (
            <MenuItem value="" disabled>
              {loading ? "Loading…" : "No company"}
            </MenuItem>
          ) : (
            availableCompanies.map((company) => (
              <MenuItem value={company.id} key={company.id}>
                {company.name}
              </MenuItem>
            ))
          )}
        </Select>
      </FormControl>

      <Backdrop
        sx={{ color: '#fff', zIndex: (theme) => theme.zIndex.drawer + 1 }}
        open={isChanging}
      >
        <CircularProgress color="inherit" />
      </Backdrop>
    </>
  )
}
