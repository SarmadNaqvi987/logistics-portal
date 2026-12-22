"use client"

import { useTransition } from "react"
import { FormControl, InputLabel, Select, MenuItem, Backdrop, CircularProgress } from "@mui/material"
import type { SelectChangeEvent } from "@mui/material"
import { useRouter } from "next/navigation"
import { useCompanySelection } from "./company-selection-context"

type CompanyDropdownProps = {
  label?: string
  showAllOption?: boolean
  allLabel?: string
}

export default function CompanyDropdown({ label = "Company", showAllOption = false, allLabel = "All" }: CompanyDropdownProps) {
  const router = useRouter()
  const { availableCompanies, selectedCompanyId, setSelectedCompanyId, loading, error } = useCompanySelection()
  const [isChanging, startTransition] = useTransition()

  const handleChange = (event: SelectChangeEvent<string>) => {
    const value = event.target.value
    startTransition(() => {
      if (value === "all") {
        setSelectedCompanyId(null)
      } else {
        setSelectedCompanyId(value || null)
      }
      router.refresh()
    })
  }

  const emptyLabel = loading ? "Loading…" : error ? "Unable to load companies" : "No company assigned"
  const selectValue =
    selectedCompanyId && availableCompanies.some((company) => company.id === selectedCompanyId)
      ? selectedCompanyId
      : showAllOption
        ? "all"
        : ""

  return (
    <>
      <FormControl
        size="small"
        sx={{
          minWidth: 240,
          backgroundColor: "#fff",
          borderRadius: 1,
          mr: { xs: 0, sm: 2 },
          mb: { xs: 1, sm: 0 },
        }}
      >
        <InputLabel id="company-dropdown-label" shrink>
          {label}
        </InputLabel>
        <Select
          labelId="company-dropdown-label"
          value={selectValue}
          label={label}
          onChange={handleChange}
          disabled={loading || isChanging || availableCompanies.length === 0}
          displayEmpty
          notched
          renderValue={(value) => {
            if (!value) return emptyLabel
            if (value === "all") return allLabel
            return availableCompanies.find((company) => company.id === value)?.name ?? emptyLabel
          }}
        >
          {showAllOption && availableCompanies.length > 0 && (
            <MenuItem value="all">
              {allLabel}
            </MenuItem>
          )}
          {availableCompanies.length === 0 ? (
            <MenuItem value="" disabled>
              {emptyLabel}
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
