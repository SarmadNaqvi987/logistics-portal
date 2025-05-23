"use client"

import type React from "react"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import Layout from "@/components/layout/layout"

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // const { user, loading } = useAuth()
  // const router = useRouter()

  // useEffect(() => {
  //   console.log("user", user, loading)
  //   if (!loading && !user) {
  //     // router.push("/login")
  //   }
  // }, [user, loading, router])

  // if (loading || !user) {
  //   return null
  // }

  return <Layout>{children}</Layout>
}
