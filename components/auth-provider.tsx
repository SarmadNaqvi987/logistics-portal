"use client"

import { createContext, useContext, useEffect, useState, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { CircularProgress, Box } from "@mui/material"
import type { User } from "@/types"
import { serverSignIn, serverSignOut } from "@/app/app/actions/auth"
import { toast } from "react-hot-toast"
import { CompanySelectionProvider } from "@/components/company-selection/company-selection-context"
type AuthContextType = {
  user: User | null
  loading: boolean
  error: string | null
  signIn: (email: string, password: string) => void
  signOut: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({
  children,
  userFromServer,
}: {
  children: React.ReactNode
  userFromServer: User | null
}) {
  const [user, setUser] = useState<User | null>(userFromServer)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    setUser(userFromServer)
  }, [userFromServer])

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      setLoading(true)
      if (!userFromServer) {
        router.push("/login")
      }
      setLoading(false)
    })

    return () => {
      authListener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!user) return

    if (user.role === "rider" && !pathname?.startsWith("/rider")) {
      router.replace("/rider")
    } else if (user.role === "printer" && !pathname?.startsWith("/printer")) {
      router.replace("/printer")
    }
  }, [user, pathname, router])
  const signIn = (email: string, password: string) => {
    startTransition(async () => {
      try {
        const { data, error } = await serverSignIn(email, password)
        if (error) {
          throw new Error(error.message)
        }
        const destination = data?.redirectTo ?? "/dashboard"
        router.push(destination)
      } catch (err) {
        console.error(err)
        toast.error("Invalid email or password")
      }
    })
  }

  const signOut = () => {
    startTransition(async () => {
      await serverSignOut()
      router.push("/login")
    })
  }

  return (
    <AuthContext.Provider value={{ user, loading, error, signIn, signOut }}>
      <CompanySelectionProvider user={user}>{children}</CompanySelectionProvider>
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used within an AuthProvider")
  return context
}
