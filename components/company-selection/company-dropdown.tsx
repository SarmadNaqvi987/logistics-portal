"use client"

import { FormControl, InputLabel, Select, MenuItem } from "@mui/material"
import type { SelectChangeEvent } from "@mui/material"
import { useRouter } from "next/navigation"
import { useCompanySelection } from "./company-selection-context"

export default function CompanyDropdown({ label = "Company" }: { label?: string }) {
  const router = useRouter()
  const { availableCompanies, selectedCompanyId, setSelectedCompanyId, loading } = useCompanySelection()

  if (availableCompanies.length === 0 && loading) {
    return null
  }

  const handleChange = (event: SelectChangeEvent<string>) => {
    const value = event.target.value
    setSelectedCompanyId(value || null)
    router.refresh()
  }

  return (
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
        disabled={loading}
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
  )
}
