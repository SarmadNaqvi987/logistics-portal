import { redirect } from "next/navigation"
import { Container, Typography } from "@mui/material"

import { CashCollectionsTab } from "@/components/supervisor/cash-collections-tab"
import { getServerUser } from "@/lib/server-auth"

export default async function CashCollectionsPage() {
    const { user } = await getServerUser()

    if (!user) {
        redirect("/login")
    }

    if (!["supervisor"].includes(user.role)) {
        return (
            <Container maxWidth="lg">
                <Typography variant="h6" sx={{ mt: 4 }}>
                    Access Denied: Supervisor role required
                </Typography>
            </Container>
        )
    }

    return <CashCollectionsTab />
}
