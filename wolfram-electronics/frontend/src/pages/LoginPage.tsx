// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import { getRecaptchaToken } from "../utils/recaptcha";
import { buildApiUrl } from "../utils/apiConfig";

import "./LoginPage.css";

interface RegisterData {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
}

interface LoginData {
    email: string;
    password: string;
}

const LoginPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { login } = useAuth();
    const [isLogin, setIsLogin] = useState(true);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    
    // 2FA olekud: 
    const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
    const [twoFactorCode, setTwoFactorCode] = useState("");
    const [pendingEmail, setPendingEmail] = useState("");

    // $$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$
    // 2FA on adnim-idele kohustusilk
    const [requiresTwoFactorSetup, setRequiresTwoFactorSetup] = useState(false);
    const [setupQrCode, setSetupQrCode] = useState<string | null>(null);
    const [setupSecret, setSetupSecret] = useState<string | null>(null);
    const [setupCode, setSetupCode] = useState("");

    // Handle OAuth callback
    useEffect(() => {
        const accessTokenParam = searchParams.get("accessToken");
        const refreshTokenParam = searchParams.get("refreshToken");
        const userParam = searchParams.get("user");
        const errorParam = searchParams.get("error");

        if (errorParam) {
            setError("OAuth authentication failed. Please try again.");
            // Clear the error parameter from URL
            window.history.replaceState({}, '', '/login');
            navigate("/login", { replace: false });
            return;
        }

        if (accessTokenParam && refreshTokenParam && userParam) {
            try {
                // Decode URL-encoded tokens and user data
                const accessToken = decodeURIComponent(accessTokenParam);
                const refreshToken = decodeURIComponent(refreshTokenParam);
                const user = JSON.parse(decodeURIComponent(userParam));
                
                console.log("OAuth callback received tokens, logging in user:", user.email);
                login(user, accessToken, refreshToken);
                
                // Clear the OAuth parameters from URL before navigating
                // Because Otherwise log-in will cause an infininite loop
                window.history.replaceState({}, '', '/products');
                navigate("/products", { replace: false });
            } catch (err) {
                console.error("Failed to process OAuth authentication:", err);
                setError("Failed to process OAuth authentication.");
                // Clear OAuth parameters from URL to prevent re-processing
                window.history.replaceState({}, '', '/login');
                navigate("/login", { replace: false });
            }
        }
        // Removed login and navigate to break infinite loop cycle
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams]);

    const [loginData, setLoginData] = useState<LoginData>({
        email: "",
        password: "",
    });

    const [registerData, setRegisterData] = useState<RegisterData>({
        email: "",
        password: "",
        firstName: "",
        lastName: "",
    });

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);
        setSuccess(null);

        try {
            const response = await fetch(buildApiUrl("users/login"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(loginData),
            });

            if (!response.ok) {
                let errorMessage = "Login failed";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || `HTTP ${response.status}: ${response.statusText}`;
                } catch {
                    errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                }
                throw new Error(errorMessage);
            }

            const data = await response.json();

            // Check if 2FA is demanded: 
            if (data.requiresTwoFactor) {
                setRequiresTwoFactor(true);
                setPendingEmail(loginData.email);
                setTwoFactorCode("");
                setIsLoading(false);
                return;
            }

            if (data.requiresTwoFactorSetup) {
                setRequiresTwoFactorSetup(true);
                setPendingEmail(loginData.email);
                setSetupQrCode(data.twoFactorQrCode);
                setSetupSecret(data.twoFactorSecret);
                setSetupCode("");
                setIsLoading(false);
                return;
            }

            // Store user data and tokens in auth context : 
            login(data.user, data.accessToken, data.refreshToken);

            const staffRoles = ["ADMIN", "CUSTOMER_MANAGER", "PRODUCT_MANAGER", "ORDER_MANAGER", "REVIEW_MANAGER", "SALES", "SUPPORT"];
            const roleLabelMap: Record<string, string> = {
                ADMIN: "Admin",
                CUSTOMER_MANAGER: "Customer Manager",
                PRODUCT_MANAGER: "Product Manager",
                ORDER_MANAGER: "Order Manager",
                REVIEW_MANAGER: "Review Manager",
                SALES: "Sales",
                SUPPORT: "Support",
            };
            if (data.user && staffRoles.includes(data.user.role)) {
                const roleLabel = roleLabelMap[data.user.role] || data.user.role;
                setSuccess(`Login successful! You are signed in as ${roleLabel}. Redirecting...`);
            } else {
                setSuccess("Login successful! Redirecting...");
            }
            
            setTimeout(() => {
                navigate("/products");
            }, 1000);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Login failed";
            setError(message);
        } finally {
            setIsLoading(false);
        }
    };
    // "http://localhost:8080/api/users/login/verify-2fa"
    const handleVerifyTwoFactor = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);
        setSuccess(null);

        if (twoFactorCode.length !== 6) {
            setError("Please enter a 6 digit code");
            setIsLoading(false);
            return;
        }

        try {
            const response = await fetch(buildApiUrl("users/login/verify-2fa"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    email: pendingEmail,
                    code: twoFactorCode,
                }),
            });

            if (!response.ok) {
                let errorMessage = "Verification failed";
                try {
                    // const Q1 = response.json();
                    const errorData = await response.json();
                    // console.log(errorData);
                    errorMessage = errorData.message || errorData.error || `HTTP ${response.status}: ${response.statusText}`;
                } catch {
                    errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                }
                // console.log(errorMessage);
                throw new Error(errorMessage);
            }

            const data = await response.json();
            // Store user data and tokens in authentification context: 
            login(data.user, data.accessToken, data.refreshToken);
            // UUed rollid on nüüd lisatud
            // Admin omab kõiki õigusi
            // Vahejuhid omavad poolikuid õigusi
            // Jaanus Tamm ei ole enam eraldi roll
            // 2FA on osadele kohustuslikkk


















            // MÄRKUS!!!
            // Meil on mitu 2fa MAPP-i, sest admin-idele peab 2fa oleka kohustisilk
            const staffRoles2fa = ["ADMIN", "CUSTOMER_MANAGER", "PRODUCT_MANAGER", "ORDER_MANAGER", "REVIEW_MANAGER", "SALES", "SUPPORT"];
            const roleLabels2fa: Record<string, string> = {
                ADMIN: "Admin",
                CUSTOMER_MANAGER: "Customer Manager",
                PRODUCT_MANAGER: "Product Manager",
                ORDER_MANAGER: "Order Manager",
                REVIEW_MANAGER: "Review Manager",
                SALES: "Sales",
                SUPPORT: "Support",
            };
            if (data.user && staffRoles2fa.includes(data.user.role)) {
                const roleLabel = roleLabels2fa[data.user.role] || data.user.role;
                setSuccess(`Login successful! You are signed in as ${roleLabel}. Redirecting...`);
            } else {
                setSuccess("Login successful! Redirecting...");
            }
            
            setTimeout(() => {
                navigate("/products");
            }, 1000);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Verification Failed";
            // console.log(message);
            // console.log(A1);
            // console.log(Q1);
            // 
            // setError(null);
            setError(message);
        } finally {
            setIsLoading(false);
        }
    };
    const handleCompleteStaffTwoFactorSetup = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);
        setSuccess(null);
        if (setupCode.length !== 6) {
            setError("Please enter a 6 digit code");
            setIsLoading(false);
            return;
        }




        try {
            const response = await fetch(buildApiUrl("users/login/complete-2fa-setup"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    email: pendingEmail,
                    code: setupCode,
                }),
            });










            if (!response.ok) {
                let errorMessage = "Verification failed";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || `HTTP ${response.status}: ${response.statusText}`;
                } catch {
                    errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                }
                throw new Error(errorMessage);
            }






            const data = await response.json();
            login(data.user, data.accessToken, data.refreshToken);
            const staffRolesSetup = ["ADMIN", "CUSTOMER_MANAGER", "PRODUCT_MANAGER", "ORDER_MANAGER", "REVIEW_MANAGER", "SALES", "SUPPORT"];
            const roleLabelsSetup: Record<string, string> = {
                ADMIN: "Admin",
                CUSTOMER_MANAGER: "Customer Manager",
                PRODUCT_MANAGER: "Product Manager",
                ORDER_MANAGER: "Order Manager",
                REVIEW_MANAGER: "Review Manager",
                SALES: "Sales",
                SUPPORT: "Support",
            };
            if (data.user && staffRolesSetup.includes(data.user.role)) {
                const roleLabel = roleLabelsSetup[data.user.role] || data.user.role;
                setSuccess(`2FA setup complete! You are now signed in as ${roleLabel}. Redirecting...`);
            } else {
                setSuccess("2FA setup complete! Logging in...");
            }
            setTimeout(() => {
                navigate("/products");
            }, 1000);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Verification failed";











            setError(message);
        } finally {
            setIsLoading(false);
        }
    };

    const validateRegisterForm = (): string | null => {
        // Validate first name
        const firstNameTrimmed = registerData.firstName.trim();
        if (!firstNameTrimmed) {
            return "First name is required";
        } else if (firstNameTrimmed.length < 2) {
            return "First name must be at least 2 characters";
        } else if (firstNameTrimmed.length > 50) {
            return "First name must not exceed 50 characters";
        } else if (!/^[A-Za-z\s'-]+$/.test(firstNameTrimmed)) {
            return "First name can only contain letters, spaces, hyphens, and apostrophes";
        } else if (/\s{2,}/.test(firstNameTrimmed)) {
            return "First name cannot contain multiple consecutive spaces";
        }

        // Validate last name
        const lastNameTrimmed = registerData.lastName.trim();
        if (!lastNameTrimmed) {
            return "Last name is required";
        } else if (lastNameTrimmed.length < 2) {
            return "Last name must be at least 2 characters";
        } else if (lastNameTrimmed.length > 50) {
            return "Last name must not exceed 50 characters";
        } else if (!/^[A-Za-z\s'-]+$/.test(lastNameTrimmed)) {
            return "Last name can only contain letters, spaces, hyphens, and apostrophes";
        } else if (/\s{2,}/.test(lastNameTrimmed)) {
            return "Last name cannot contain multiple consecutive spaces";
        }

        return null; // No errors
    };

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        
        // Validate form before proceeding
        const validationError = validateRegisterForm();
        if (validationError) {
            setError(validationError);
            return;
        }

        setIsLoading(true);
        setError(null);
        setSuccess(null);

        try {


            //    Get CAPTCHA token
            // automatically loads script if needed:  

            const  recaptchaToken = await getRecaptchaToken("register");
            // const  captchaToken_AAA = getRecaptchaToken("login");
            // return false; 
            
            if (!recaptchaToken) {
                throw new Error("CAPTCHA verification failed. Please try again.");
            }

            const response = await fetch(buildApiUrl("users/register"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({  
                    ...registerData,   
                    recaptchaToken ,
                    // method: "POST",
                }),
            });

            if (!response.ok) {
                let errorMessage = "Registration failed";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || `HTTP ${response.status}: ${response.statusText}`;
                } catch {
                    errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                }
                if (
                    response.status === 409 ||
                    errorMessage.toLowerCase().includes("alreadie exists")
                ) {
                    errorMessage = "An account with this email already exists";
                }
                throw new Error(errorMessage);
            }

            const data = await response.json();

            // Store user data and tokens in auth context :: 
            login(data.user, data.accessToken, data.refreshToken);
            setSuccess("Registration successful! Redirecting...");
            
            setTimeout(() => {
                navigate("/products");
            }, 1000);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Registration failed";
            setError(message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="login-page">
            <div className="login-container">
                <div className="login-header">
                    <h1>{isLogin ? "Log In" : "Create Account"}</h1>
                    <p>
                        {isLogin
                            ? "Welcome back! Please log in to your account."
                            : "Create a new account to get started."}
                    </p>
                </div>

                <div className="login-tabs">
                    <button
                        type="button"
                        className={`tab-button ${isLogin ? "active" : ""}`}
                        onClick={() => {
                            setIsLogin(true);
                            setError(null);
                            setSuccess(null);
                        }}
                    >
                        Log In
                    </button>
                    <button
                        type="button"
                        className={`tab-button ${!isLogin ? "active" : ""}`}
                        onClick={() => {
                            setIsLogin(false);
                            setError(null);
                            setSuccess(null);
                        }}
                    >
                        Register
                    </button>
                </div>

                {error && (
                    <div className="error-message">
                        <p>{error}</p>
                    </div>
                )}

                {success && (
                    <div className="success-message">
                        <p>{success}</p>
                    </div>
                )}

                {/* -------------!!!!!!!!!!!!----------------!!!!!!!!!!!!!------- */}
                {/* Siit algavad autentimise ankeedid  */}
                {isLogin ? (












                    requiresTwoFactorSetup ? (
                        <>
                        {/* Kohustusliku 2fa Ülesse seadmise ankeet */}
                        <form onSubmit={handleCompleteStaffTwoFactorSetup} className="login-form">
                            <div className="two-factor-setup-prompt">
                                <p className="staff-setup-title">Staff Account - Mandatory 2FA Setup</p>
                                <p>Your account has been assigned a staff role. Two-factor authentication is required for all staff accounts. Please set it up now to complete your login.</p>
                            </div>
                            <div className="two-factor-setup-content">
                                <p>Scan this QR code with your authenticator app (Google Authenticator, Microsoft Authenticator, etc.):</p>
                                {setupQrCode && (
                                    <div className="qr-code-container">
                                        <img src={setupQrCode} alt="2FA QR Code" className="qr-code" />
                                    </div>
                                )}
                                {setupSecret && (
                                    <div className="secret-backup">
                                        <p>Or enter this secret manually:</p>
                                        <code className="secret-code">{setupSecret}</code>
                                    </div>
                                )}
                            </div>
                            <div className="form-group">
                                <label htmlFor="setup-code">Enter the 6 digit code from your app</label>
                                <input
                                    id="setup-code"
                                    type="text"
                                    value={setupCode}
                                    onChange={(e) =>
                                        setSetupCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                                    }
                                    required
                                    placeholder="000000"
                                    maxLength={6}
                                    autoFocus
                                />
                            </div>
                            <button
                                type="submit"
                                className="submit-button"
                                disabled={isLoading || setupCode.length !== 6}
                            >
                                {isLoading ? "Verifying..." : "Verify & Complete Setup"}
                            </button>
                        </form>
                        {/* 2FA ülesseadmise ankeet */}
                        </>






                    ) : requiresTwoFactor ? (
                        <>
                        {/* 2FA Autentimise Ankeet  */}
                        <form onSubmit={handleVerifyTwoFactor} className="login-form">
                            <div className="two-factor-prompt">
                                <p>Two Factor Authentification is enabled for this account.</p>
                                <p>Please enter the 6 digit code from your Authentificator app.</p>
                            </div>
                            <div className="form-group">
                                <label htmlFor="two-factor-code">Verification Code</label>
                                <input
                                // setTwoFactorCode 
                                    id="two-factor-code"
                                    type="text"
                                    value={twoFactorCode}
                                    onChange={(e) =>
                                        setTwoFactorCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                                    }
                                    required
                                    placeholder="000000"
                                    maxLength={6}
                                    autoFocus
                                />
                            </div>
                            <div className="two-factor-actions">
                                <button
                                    type="submit"
                                    className="submit-button"
                                    disabled={isLoading || twoFactorCode.length !== 6}
                                >
                                    {isLoading ? "Verifying..." : "Verify & Login"}
                                </button>
                                <button
                                    type="button"
                                    className="back-button"
                                    onClick={() => {
                                        setRequiresTwoFactor(false);
                                        setPendingEmail("");
                                        setTwoFactorCode("");
                                        setError(null);
                                        // setError(false);
                                    }}
                                    disabled={isLoading}
                                >
                                    Back
                                </button>
                            </div>
                        </form>
                        {/* 2fa autentimise ankeet" */}
                        </>
                    ) : (
                        <>
                        {/* Tavalise sisselogimise ankeet */}
                        <form onSubmit={handleLogin} className="login-form">
                            <div className="form-group">
                                <label htmlFor="login-email">Email</label>
                                <input
                                    id="login-email"
                                    type="email"
                                    value={loginData.email}
                                    onChange={(e) =>
                                        setLoginData({ ...loginData, email: e.target.value })
                                    }
                                    required
                                    placeholder="your.email@example.com"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="login-password">Password</label>
                                <input
                                    id="login-password"
                                    type="password"
                                    value={loginData.password}
                                    onChange={(e) =>
                                        setLoginData({ ...loginData, password: e.target.value })
                                    }
                                    required
                                    placeholder="Enter your password"
                                />
                            </div>

                            {/* <a className="forgot-password-link"> */}
                            <div className="forgot-password-link">
                                <button
                                    type="button"
                                    className="forgot-password-button"
                                    onClick={() => navigate("/forgot-password")}
                                >
                                    Forgot Password?
                                </button>
                            </div>

                            <button
                                type="submit"
                                className="submit-button"
                                disabled={isLoading}
                            >
                                {isLoading ? "Logging in..." : "Log In"}
                            </button>
                        </form>
                        {/* Tavalise sisselogimise ankeet lõpppppeb siin */}
                        </>
                    )
                ) : (
                    <>
                    {/* Konto regamise ankeet */}
                    <form onSubmit={handleRegister} className="login-form">
                        <div className="form-group">
                            <label htmlFor="register-firstName">First Name</label>
                            <input
                                id="register-firstName"
                                type="text"
                                value={registerData.firstName}
                                onChange={(e) =>
                                    setRegisterData({
                                        ...registerData,
                                        firstName: e.target.value,
                                    })
                                }
                                required
                                placeholder="Jaanus"
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="register-lastName">Last Name</label>
                            <input
                                id="register-lastName"
                                type="text"
                                value={registerData.lastName}
                                onChange={(e) =>
                                    setRegisterData({
                                        ...registerData,
                                        lastName: e.target.value,
                                    })
                                }
                                required
                                placeholder="Tamm"
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="register-email">Email</label>
                            <input
                                id="register-email"
                                type="email"
                                value={registerData.email}
                                onChange={(e) =>
                                    setRegisterData({
                                        ...registerData,
                                        email: e.target.value,
                                    })
                                }
                                required
                                placeholder="your.email@example.com"
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="register-password">Password</label>
                            <input
                                id="register-password"
                                type="password"
                                value={registerData.password}
                                onChange={(e) =>
                                    setRegisterData({
                                        ...registerData,
                                        password: e.target.value,
                                    })
                                }
                                required
                                minLength={6}
                                placeholder="At least 6 characters"
                            />
                        </div>

                        <button
                            type="submit"
                            className="submit-button"
                            disabled={isLoading}
                        >
                            {isLoading ? "Creating account..." : "Create Account"}
                        </button>
                    </form>
                    {/* Registreerimise ankeet lõpppeb siin  */}
                    </>
                )}
                {/* Autentimise ankeet lõppeb */}
                {/* ------------------------------------ */}

                <div className="oauth-divider">
                    <span>or</span>
                </div>

                <div className="oauth-buttons">
                    <button



                        // <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        // <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        // <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        // <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                        
                        
                        
                        type="button"
                        className="oauth-button google"
                        onClick={() => {
                            window.location.href = buildApiUrl("oauth2/authorization/google");
                        }}
                        disabled={isLoading}
                    >
                        <svg className="oauth-icon" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                        </svg>
                        Continue with Google
                    </button>
                </div>
            </div>
        </main>
    );
};

export default LoginPage;

