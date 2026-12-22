"use client"

import { createContext, useContext, useEffect, useState, useCallback } from "react"
import type { Company, User } from "@/types"
import { fetchAvailableCompanies } from "@/app/app/actions/company-selection"
import { readSelectedCompanyIdFromDocument, writeSelectedCompanyIdToDocument } from "@/lib/company-selection"

type CompanySelectionContextValue = {
  selectedCompanyId: string | null
  setSelectedCompanyId: (companyId: string | null) => void
  availableCompanies: Company[]
  loading: boolean
  error: string | null
}

const CompanySelectionContext = createContext<CompanySelectionContextValue | undefined>(undefined)

export function CompanySelectionProvider({
  children,
  user,
}: {
  children: React.ReactNode
  user: User | null
}) {
  const [availableCompanies, setAvailableCompanies] = useState<Company[]>([])
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false

    const loadCompanies = async () => {
      if (!user) {
        setAvailableCompanies([])
        setSelectedCompanyId(null)
        setError(null)
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        const loadedCompanies = await fetchAvailableCompanies()
        const companies =
          loadedCompanies.length > 0
            ? loadedCompanies
            : user.company
              ? [user.company]
              : []

        if (isCancelled) return

        setAvailableCompanies(companies)

        const savedSelection = readSelectedCompanyIdFromDocument()
        const hasSaved = Boolean(savedSelection && companies.some((company) => company.id === savedSelection))
        const defaultSelection =
          hasSaved
            ? savedSelection
            : user.role === "super_admin"
              ? null
              : companies[0]?.id ?? user.company_id ?? null

        const authorizedDefault =
          defaultSelection && companies.some((company) => company.id === defaultSelection)
            ? defaultSelection
            : user.role === "super_admin"
              ? null
              : companies[0]?.id ?? null

        setSelectedCompanyId(authorizedDefault)
        writeSelectedCompanyIdToDocument(authorizedDefault)
      } catch (loadError) {
        console.error("Failed to load companies:", loadError)
        if (!isCancelled) {
          setAvailableCompanies([])
          setSelectedCompanyId(null)
          setError(loadError instanceof Error ? loadError.message : "Unable to load companies.")
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    loadCompanies()

    return () => {
      isCancelled = true
    }
  }, [user?.id, user?.role, user?.company_id])

  const updateSelectedCompanyId = useCallback((companyId: string | null) => {
    const normalized = companyId && companyId.toLowerCase() === "all" ? null : companyId
    setSelectedCompanyId(normalized)
    writeSelectedCompanyIdToDocument(normalized)
  }, [])

  return (
    <CompanySelectionContext.Provider
      value={{
        selectedCompanyId,
        setSelectedCompanyId: updateSelectedCompanyId,
        availableCompanies,
        loading,
        error,
      }}
    >
      {children}
    </CompanySelectionContext.Provider>
  )
}

export function useCompanySelection() {
  const context = useContext(CompanySelectionContext)
  if (!context) {
    throw new Error("useCompanySelection must be used within a CompanySelectionProvider")
  }
  return context
}
