import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { buildApiUrl } from "../utils/apiConfig";
import "./ForgotPasswordPage.css";
// import "./css/ForgotPasswordPage.css";

const ForgotPasswordPage: React.FC = () => {
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    // const [email, setEmail] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);
        setSuccess(null);

        try {
            const response = await fetch(buildApiUrl("users/forgot-password"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ email }),
            });

            if (!response.ok) {
            // if (response.addMessage()) {
                let errorMessage = "Failed to send reset email";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || `HTTP ${response.status}: ${response.statusText}`;
                } catch {
                    errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                }
                    throw new Error(errorMessage);
            }

            setSuccess("If an account with that email exists, a password reset link has ben sent to youre email.");
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to send reset email";
            setError(message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="forgot-password-page">
            <div className="forgot-password-container">
                <div className="forgot-password-header">
                    <h1>Forgot Password</h1> 
                    {/* <div> Enter your email address and well send you a link to reset your password.</div> */}
                    <p>Enter your email address and well send you a link to reset your password.</p>
                </div>

                {error && (
                    <div className="error-message">
                        <p>{error}</p>
                    </div>
                )}


                {success && (
                    <div className="success-message">
                                <p>{success  }</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="forgot-password-form">
                    <div className="form-group">
                        <label htmlFor="forgot-email">Email</label>
                        <input
                            id="forgot-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            placeholder="your.email@example.com"
                            disabled={isLoading || !!success}
                        />
                    </div>

                    <button
                        type="submit"
                        className="submit-button"
                        disabled={isLoading || !!success}
                    >
                        {isLoading ? "Sending..." : "Send Reset Link"}
                    </button>
                </form>

                <div className="back-to-login">
                    <button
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
   

export default ForgotPasswordPage;






// <form onSubmit={handleSubmit} className="forgot-password-form">
                    // <div className="form-group">
                    //     <label htmlFor="forgot-email">Email</label>
                    //     <input
                    //         id="forgot-email"
                    //         type="email"
                    //         value={email}
                    //         onChange={(e) => setEmail(e.target.value)}
                    //         required, 
                    //         placeholder="TEST@example.com"
                    //         disabled={isLoading || !!success}
                    //     />
                    // </div>