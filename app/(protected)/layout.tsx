
import Layout from "@/components/layout/layout"
import { AuthProvider } from "@/components/auth-provider"
import AppToaster from "@/components/app-toaster"
import { getServerUser } from "@/lib/server-auth"

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user: userFromServer } = await getServerUser()

  return <AuthProvider userFromServer={userFromServer}>
    {
      !userFromServer ? 
        <div className="flex flex-col items-center justify-center h-screen">
          <h1 className="text-2xl font-bold">Please login to access this page</h1>
          <p className="text-lg">Redirecting to login page...</p>
          <p className="text-lg">If you are not redirected, click <a href="/login" className="text-blue-500">here</a></p>
        </div>
      :
    <Layout>
      {children}
      <AppToaster />
    </Layout>}
    </AuthProvider>
}
