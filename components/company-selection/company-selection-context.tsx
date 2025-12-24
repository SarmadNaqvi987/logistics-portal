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

      try {
        let companies: Company[] = []

        if (user.role === "super_admin") {
          const { data, error } = await supabase
            .from("companies")
            .select("*")
            .eq("active", true)
            .order("name")
          if (error) throw error
          companies = (data ?? []) as Company[]
        } else {
          // 1) linked companies
          const { data: links, error } = await supabase
            .from("user_companies")
            .select("company:companies!user_companies_company_id_fkey(*)")
            .eq("user_id", user.id)

          if (error) throw error

          // 2) primary company from users.company_id
          const { data: userComany, error: err } = await supabase
            .from("users")
            .select("company:users_company_id_fkey(*)")
            .eq("id", user.id)
            .maybeSingle()

          if (err) throw err

          // 3) de-dupe + active filter
          const byId = new Map<string, Company>()

          for (const c of (links ?? []).map(l => l.company).filter(Boolean) as Company[]) {
            if (c.active) byId.set(c.id, c)
          }

          const userCompany = userComany?.company as Company | null | undefined
          if (userCompany?.active) byId.set(userCompany.id, userCompany)

          companies = Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name))
        }

        if (isCancelled) return

        setAvailableCompanies(companies)

        const savedSelection = readSelectedCompanyIdFromDocument()
        const hasSaved = savedSelection && companies.some((company) => company.id === savedSelection)
        const defaultSelection =
          hasSaved
            ? savedSelection
            : user.role === "super_admin"
              ? null
              : companies[0]?.id ?? null

        setSelectedCompanyId(defaultSelection)
        writeSelectedCompanyIdToDocument(defaultSelection)
      } catch (error) {
        console.error("Failed to load companies:", error)
        setAvailableCompanies([])
        setSelectedCompanyId(null)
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
  }, [user])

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
