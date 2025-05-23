

import Layout from "@/components/layout/layout"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { cookies } from "next/headers"
import { AuthProvider } from "@/components/auth-provider"
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = createServerComponentClient({ cookies })
  const {
    data: { session },
  } = await supabase.auth.getSession()

  let userFromServer = null
  // console.log("session", session)
  if (session?.user) {
    const { data: userData, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", session.user.id).maybeSingle()
    // console.log("userData", userData,error)
    userFromServer = userData
    // console.log("userFromServer", userFromServer)
  }
  return <AuthProvider userFromServer={userFromServer}>
    {
      !userFromServer ? 
        <div className="flex flex-col items-center justify-center h-screen">
          <h1 className="text-2xl font-bold">Please login to access this page</h1>
          <p className="text-lg">Redirecting to login page...</p>
          <p className="text-lg">If you are not redirected, click <a href="/login" className="text-blue-500">here</a></p>
        </div>
      :
    <Layout>{children}</Layout>}
    </AuthProvider>
}
