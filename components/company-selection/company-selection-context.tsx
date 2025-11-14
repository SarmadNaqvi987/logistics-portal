"use client"

import { createContext, useContext, useEffect, useState, useCallback } from "react"
import { supabase } from "@/lib/supabase"
import type { Company, User } from "@/types"
import { readSelectedCompanyIdFromDocument, writeSelectedCompanyIdToDocument } from "@/lib/company-selection"

type CompanySelectionContextValue = {
  selectedCompanyId: string | null
  setSelectedCompanyId: (companyId: string | null) => void
  availableCompanies: Company[]
  loading: boolean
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

  useEffect(() => {
    let isCancelled = false

    const loadCompanies = async () => {
      if (!user) {
        setAvailableCompanies([])
        setSelectedCompanyId(null)
        setLoading(false)
        return
      }

      setLoading(true)

      let query = supabase.from("companies").select("*").order("name", { ascending: true })
      if (user.role === "admin") {
        query = query.eq("created_by", user.id)
      }

      const { data, error } = await query

      if (isCancelled) {
        return
      }

      if (error) {
        console.error("Failed to load companies:", error)
        setAvailableCompanies([])
        setSelectedCompanyId(user.company?.id ?? null)
        setLoading(false)
        return
      }

      const fetched = (data ?? []) as Company[]
      const mergedCompanies =
        user.company && !fetched.some((company) => company.id === user.company?.id)
          ? [user.company, ...fetched]
          : fetched

      setAvailableCompanies(mergedCompanies)

      const savedSelection = readSelectedCompanyIdFromDocument()
      const hasSaved = savedSelection && mergedCompanies.some((company) => company.id === savedSelection)
      const defaultSelection =
        hasSaved || (savedSelection === null && mergedCompanies.length === 0)
          ? savedSelection
          : user.company
            ? user.company.id
            : mergedCompanies[0]?.id ?? null

      setSelectedCompanyId(defaultSelection)
      writeSelectedCompanyIdToDocument(defaultSelection)
      setLoading(false)
    }

    loadCompanies()

    return () => {
      isCancelled = true
    }
  }, [user])

  const updateSelectedCompanyId = useCallback((companyId: string | null) => {
    setSelectedCompanyId(companyId)
    writeSelectedCompanyIdToDocument(companyId)
  }, [])

  return (
    <CompanySelectionContext.Provider
      value={{
        selectedCompanyId,
        setSelectedCompanyId: updateSelectedCompanyId,
        availableCompanies,
        loading,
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
