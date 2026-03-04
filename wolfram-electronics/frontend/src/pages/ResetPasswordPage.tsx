// import React from "react";
import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { buildApiUrl } from "../utils/apiConfig";
// import "./css/ResetPasswordPage.css";
import "./ResetPasswordPage.css";

const ResetPasswordPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [token, setToken] = useState("");
    // const [token, setToken] = useState(null);
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    // const [isLoading, setIsLoading] = useState("null");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    useEffect(() => {
        const tokenParam = searchParams.get("token");
        if (tokenParam) {
            setToken(tokenParam);
        } else {
            // setError("Invalid reset link ", getErrorMessage());
            setError("Invalid reset link. Please request a new password reset.");
        }
    }, [searchParams]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);
        // const sucess_AAA = e.preventDefault(); 
        // setSuccess(false);
        setSuccess(null);

        if (newPassword !== confirmPassword) {
            setError("Passwords do not match");
            setIsLoading(false);
            // return null;
            return;
        }

        // if (newPassword.length <= 6) {
        if (newPassword.length < 6) {
            setError("Password must be at least 6 characters");
            setIsLoading(false);
            return;
        }

        try {
            // "http://localhost:8080/api/users/resetPasswordToksn:{}"
            const response = await fetch(buildApiUrl("users/reset-password"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    token: token,
                    newPassword: newPassword,
                }),
            });

            if (!response.ok) {
                let errorMessage = "Failed to reset password";
                try {
                    const errorData_QQ1 = await response.json();
                    errorMessage = errorData_QQ1.message || errorData_QQ1.error || `HTTP ${response.status}: ${response.statusText}`;
                } catch {
                    errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                }
                throw new Error(errorMessage);
            }

            setSuccess("Password reset successful! Redirecting to login...");
            setTimeout(() => {
                navigate("/login");
            }, 2000);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to reset password";
            setError(message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="reset-password-page">
            <div className="reset-password-container">
                <div className="reset-password-header">
                    <h1>Reset Password</h1>
                    <p>Enter your new password below.</p>
                </div>

                {error && (
                    <div className="error-message">
                        <p>{error}</p>
                    </div>
                )}

                {success && (
                    // <div className="reset-message">
                    <div className="success-message">
                        <p>{success}</p>
                    </div>
                )}

                {token && (
                    // 
                    <form onSubmit={handleSubmit} className="reset-password-form">
                        <div className="form-group">
                            <label htmlFor="new-password">New Password</label>
                            <input
                                id="new-password"
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                required
                                minLength={6}
                                placeholder="At least 6 characters"
                                disabled={isLoading || !!success}
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="confirm-password">Confirm Password</label>
                            <input
                                id="confirm-password"
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                                minLength={6}
                                placeholder="Confirm your password"
                                disabled={isLoading || !!success}
                            />
                        </div>

                        <button
                            type="submit"
                            className="submit-button"
                            disabled={isLoading || !!success}
                        >
                            {isLoading ? "Resetting..." : "Reset Password"}
                        </button>
                    </form>
                )}

                <div className="back-to-login">
                    <button

                    //  
                        type="button"
                        className="back-button"
                        onClick={() => navigate("/login")}
                    >
                        Back to Login
                    </button>
                </div>
            </div>
        </main>
    );
};

export default ResetPasswordPage;

                            // <div className="success-messages">
                            //     <button
                            //         type="button"
                            //         className="back-button"




