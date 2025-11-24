"use client"

import { useState } from "react"
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Stack,
    Typography,
    Alert,
} from "@mui/material"

interface ResetPasswordDialogProps {
    open: boolean
    userName: string
    onClose: () => void
    onSubmit: (newPassword: string) => Promise<void>
}

export default function ResetPasswordDialog({ open, userName, onClose, onSubmit }: ResetPasswordDialogProps) {
    const [password, setPassword] = useState("")
    const [confirmPassword, setConfirmPassword] = useState("")
    const [error, setError] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)

    const handleClose = () => {
        setPassword("")
        setConfirmPassword("")
        setError("")
        onClose()
    }

    const handleSubmit = async () => {
        setError("")

        // Validation
        if (!password || !confirmPassword) {
            setError("Both fields are required")
            return
        }

        if (password.length < 6) {
            setError("Password must be at least 6 characters long")
            return
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match")
            return
        }

        setIsSubmitting(true)
        try {
            await onSubmit(password)
            handleClose()
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to reset password")
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
            <DialogTitle>Reset Password for {userName}</DialogTitle>
            <DialogContent>
                <Stack spacing={3} sx={{ mt: 2 }}>
                    {error && <Alert severity="error">{error}</Alert>}

                    <Typography variant="body2" color="text.secondary">
                        Enter a new password for this user. The password must be at least 6 characters long.
                    </Typography>

                    <TextField
                        label="New Password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        fullWidth
                        required
                        autoFocus
                        disabled={isSubmitting}
                    />

                    <TextField
                        label="Confirm Password"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        fullWidth
                        required
                        disabled={isSubmitting}
                        onKeyPress={(e) => {
                            if (e.key === "Enter") {
                                handleSubmit()
                            }
                        }}
                    />
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={handleClose} disabled={isSubmitting}>
                    Cancel
                </Button>
                <Button onClick={handleSubmit} variant="contained" color="primary" disabled={isSubmitting}>
                    {isSubmitting ? "Resetting..." : "Reset Password"}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
