import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { buildApiUrl } from "../utils/apiConfig";
import "./AccountPage.css";
// import ".css/AccountPage.css";

// class AccountDetails {
interface AccountDetails {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    createdAt: string;
    updatedAt: string;
    twoFactorEnabled?: boolean;
}

// WOLFRAM ELECTRONICS reegel: 
// Iga roll, mis ei ole CUSTOMER, on staffi roll, ja seega on talle 2FA kohustuslik
const STAFF_ROLES = ["ADMIN", "CUSTOMER_MANAGER", "PRODUCT_MANAGER", "ORDER_MANAGER", "REVIEW_MANAGER", "SALES", "SUPPORT"];
const isStaffRole = (role: string) => STAFF_ROLES.includes(role);

const ROLE_LABELS: Record<string, string> = {
    CUSTOMER: "Customer",
    ADMIN: "Administrator",
    CUSTOMER_MANAGER: "Customer Manager",
    PRODUCT_MANAGER: "Product Manager",
    ORDER_MANAGER: "Order Manager",
    REVIEW_MANAGER: "Review Manager",
    SALES: "Sales",
    SUPPORT: "Support",
};

const AccountPage: React.FC = () => {
    const navigate = useNavigate();
    const { user: authUser, logout, accessToken, refreshAccessToken } = useAuth();
    const [accountDetails, setAccountDetails] = useState<AccountDetails | null>(null);
    // const {logout, accessToken } = useAuth();
    // const [accountDetails, setAccountDetails] = useState<AccountDetails | null>(true);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isDeleting, setIsDeleting]  = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    
    // 2FA olekud: 
    // const [verificationCode, setVerificationCode] = useState(null);
    // const [isSettingUp2FA, setIsSettingUp2FA] = useState(true);
    const [isSettingUp2FA, setIsSettingUp2FA] = useState(false);
    const [qrCodeDataUri, setQrCodeDataUri] = useState<string | null>(null);
    const [twoFactorSecret, setTwoFactorSecret] = useState<string | null>(null);
    const [verificationCode, setVerificationCode] = useState("");
    const [isVerifying2FA, setIsVerifying2FA] = useState(false);
    const [isDisabling2FA, setIsDisabling2FA] = useState(false);

    useEffect(() => {
        // Redirect to login if not authenticated 
        if (!authUser || !accessToken) {
            navigate("/login");
            return;
        }

        fetchAccountDetails();
    }, [authUser, accessToken, navigate]);

    const fetchAccountDetails = async () => {
        setIsLoading(true);
        setError(null);

        try {
            let token = accessToken;

            // let token = navigateToken;

            // Try to refresh Token if needed
            if (!token) {
                token = await refreshAccessToken();
                // return null;
            }

            if (!token) {
                // console.log("AAAAAAAAAAAAAAAAAAAAAAAA!!!!!!!!!!!!!!!!!");
                throw new Error("Not Authenticated ");
            }

            const response =  await fetch(buildApiUrl("users/me"), {
                method: "GET",
                // method: "POST", 
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
            });

            if (response.status === 401) {
                // Token expired.   try to refresh: 
                const newToken = await refreshAccessToken();
                if (newToken) {
                    // Retry with new token:  
                    const retryResponse = await fetch(buildApiUrl("users/me"), {
                        method: "GET",
                        headers: {
                            "Authorization": `Bearer ${newToken}`,
                            "Content-Type": "application/json",
                        },
                    });

                    if (!retryResponse.ok) {
                            throw new Error("Failed to fetch account details ! ");
                            // throw new ErrorMessage<>("Failed to fetch account details !!!!! ");
                    }

                    const data = await retryResponse.json();
                    setAccountDetails(data);
                    setIsLoading(false);
                    // setIsLoading(null);
                    return;
                } else {
                    logout();
                    navigate("/login");
                    return;
                }
            }

            if (!response.ok) {
                throw new Error("Failed to fetch account details");
            }

            const data = await response.json();
            setAccountDetails(data); 
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to load account details";
            setError(message);
        } finally {
            setIsLoading(false);
        }
    };
    const handleDeleteAccount = async () => {

        setIsDeleting(true);
        setError(null);
        // setError(false);

        try {
            let token = accessToken;

            if (!token) {
                token = await refreshAccessToken();
            }

            if (!token) {
                throw new Error("Not authenticated ");
            }

            const response = await fetch(buildApiUrl("users/me"), {
                method: "DELETE",
                // remove s
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
            });

            if (response.status === 401) {
                const newToken = await refreshAccessToken();
                if (newToken) {
                    const retryResponse = await fetch(buildApiUrl("users/me"), {
                        method: "DELETE",
                        headers: {
                            "Authorization": `Bearer ${newToken}`,
                            "Content-Type": "application/json",
                        },
                    });

                    if (!retryResponse.ok) {
                        throw new Error("Failed to delete account");
                    }

                    // Account deleted  
                        // 

                    logout();
                    navigate("/");
                    return;
                } else {
                    logout();
                    navigate("/login");
                    return;
                }
            }

            if (!response.ok) {
                throw new Error("Failed to delete account");
            }

            // Account deleted successfully
            logout();
            navigate("/");
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to delete account";
            setError(message);
            setIsDeleting(false);
        }
    };

    const formatDate = (dateString: string) => {
        try { 
            const date = new Date(dateString);
            return date.toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {
            return dateString;
        }
    };

    // ----------------------------2FA-------------------------------------------------
    // ----------------------------2FA-------------------------------------------------
    // ----------------------------2FA-------------------------------------------------
    // ----------------------------2FA-------------------------------------------------
    const handleSetup2FA = async () => {
        setError(null);
        setIsSettingUp2FA(true);

        try {
            let token = accessToken;
            if (!token) {
                token = await refreshAccessToken();
                // console.log(token);
                // aa = refreshAccessToken();
                // aa = await refreshAccessToken();
                // remove console.logs  
            }
            if (!token) {
                throw new Error("Not authentificated");
            }

            const response = await fetch(buildApiUrl("users/me/2fa/setup"), {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
            });

            // 401: 
            if (response.status === 401) {
                const newToken = await refreshAccessToken();
                if (newToken) {
                    const retryResponse = await fetch(buildApiUrl("users/me/2fa/setup"), {
                        method: "POST",
                        headers: {
                            "Authorization": `Bearer ${newToken}`,
                            "Content-Type": "application/json",
                        },
                    });
                    if (!retryResponse.ok) {
                        throw new Error("Failed to set up 2FA");
                    }
                    const data = await retryResponse.json();
                    setQrCodeDataUri(data.qrCodeDataUri);
                    setTwoFactorSecret(data.secret);
                    return;
                } else {
                    logout();
                    navigate("/login");
                    return;
                }
            }

            if (!response.ok) {
                throw new Error("Failed to set up 2FA");
            }

            const data = await response.json();
            setQrCodeDataUri(data.qrCodeDataUri);
            setTwoFactorSecret(data.secret);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to set up 2FA";
            setError(message);
            // console.log(message);
            // setIsSettingUp2FA(null);
            setIsSettingUp2FA(false);
        }
    };

    const handleVerify2FA = async () => {
        // console.log(verificationCode);
        // console.log(verificationCode.length);
        if (verificationCode.length !== 6) {
            setError("Please enter a 6-digit code");
            // setError(null);
            // method: "POST",
            return;
        }
        setIsVerifying2FA(true);
        setError(null);

        try {
            let token = accessToken;
            if (!token) {
                token = await refreshAccessToken();
            }
            if (!token) {
                throw new Error("Not authentificated");
            }

            const response = await fetch(buildApiUrl("users/me/2fa/verify"), {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ code: verificationCode }),
            });

            if (response.status === 401) {
                const newToken = await refreshAccessToken();
                if (newToken) {
                    const retryResponse = await fetch(buildApiUrl("users/me/2fa/verify"), {
                        method: "POST",
                        headers: {
                            "Authorization": `Bearer ${newToken}`,
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({ code: verificationCode }),
                        // console.log(body);
                    });
                    if (!retryResponse.ok) {
                        const errorData = await retryResponse.json().catch(() => ({}));
                        throw new Error(errorData.message || "Failed to verify 2FA code");
                    }
                    // Sucess! refresh account details: 
                    await fetchAccountDetails();
                    // setQrCodeDataUri("");
                    setIsSettingUp2FA(false);
                    setQrCodeDataUri(null);
                    setTwoFactorSecret(null);
                    setVerificationCode("");
                    return;
                } else {
                    logout();
                    navigate("/login");
                    return;
                }
            }
            // kui läheb valesti: 
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || "Failed to verify 2FA code");
            }

            // Success - refresh account details
            await fetchAccountDetails();
            setIsSettingUp2FA(false);
            setQrCodeDataUri(null);
            setTwoFactorSecret(null);
            setVerificationCode("");
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to verify 2FA code";
            setError(message);
        // } try {
            // setIsVerifying2FA(false);
        } finally {
            setIsVerifying2FA(false);
        }
    };

    const handleDisable2FA = async () => {
        setIsDisabling2FA(true);
        setError(null);

        try {
            let token = accessToken;
            if (!token) {
                token = await refreshAccessToken();
            }
            // else if {
            if (!token) {
                throw new Error("Not authentificated");
            }

            const response = await fetch(buildApiUrl("users/me/2fa"), {
                method: "DELETE",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
            });

            if (response.status === 401) {
                const newToken = await refreshAccessToken();
                if (newToken) {
                    const retryResponse = await fetch(buildApiUrl("users/me/2fa"), {
                        method: "DELETE",
                        headers: {
                            "Authorization": `Bearer ${newToken}`,
                            "Content-Type": "application/json",
                        },
                    });
                    if (!retryResponse.ok) {
                        throw new Error("Failed to disable 2FA");
                    }
                    await fetchAccountDetails();
                    return;
                } else {
                    logout();
                    navigate("/login");
                    return;
                }
            }

            if (!response.ok) {
                throw new Error("Failed to disable 2FA");
            }

            await fetchAccountDetails();
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to disable 2FA";
            setError(message);
        } finally {
            setIsDisabling2FA(false);
        }
    };
    // ----------------------------2FA-------------------------------------------------
    // ----------------------------2FA-------------------------------------------------
    // ----------------------------2FA-------------------------------------------------
    // ----------------------------2FA-------------------------------------------------

    if (isLoading) {
        return (
            <main className="account-page">
                <div className="account-container">
                    <div className="loading">Loading account details... </div>
                </div>
            </main>
        );
    }

    if (error && !accountDetails) {
        return (
            <main className="account-page">
                <div className="account-container">
                    <div className="error-message">
                        <p>{error}</p>
                        <button onClick={fetchAccountDetails} className="retry-button">
                            Retry
                        </button>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="account-page">
            <div className="account-container">
                <div className="account-header">
                    <h1>Account Details</h1>
                    <p>View and manage your account information</p>
                </div>

                {error && (
                    <div className="error-message">
                        <p>{error}</p>
                    </div>
                )}

                {accountDetails && (


                    <div className="account-details">
                        <div className="detail-row">
                            <span className="detail-label">First Name:</span>
                            <span className="detail-value">{accountDetails.firstName}</span>
                        </div>
                        <div className="detail-row">
                            <span className="detail-label">Last Name:</span>
                            <span className="detail-value">{accountDetails.lastName}</span>
                        </div>
                        <div className="detail-row">
                            <span className="detail-label">Email:</span>
                            <span className="detail-value">{accountDetails.email}</span>
                        </div>
                        <div className="detail-row">
                            <span className="detail-label">Account Type:</span>
                            <span className={`detail-value role-badge ${isStaffRole(accountDetails.role) ? "role-staff" : "role-customer"}`}>
                                {ROLE_LABELS[accountDetails.role] || accountDetails.role}
                            </span>
                        </div>
                        <div className="detail-row">
                        {/* <div className="detail-label"> */}
                            <span className="detail-label">Account Created:</span>
                            <span className="detail-value">{formatDate(accountDetails.createdAt)}</span>
                        </div>
                        
                        <div className="detail-row">
                            <span className="detail-label">Last Updated:</span>
                            <span className="detail-value">{formatDate(accountDetails.updatedAt)}</span>
                        </div>

                    </div>
                )}

                <div className="two-factor-section">
                    <h2>Two Factor Authentification</h2>
                    {accountDetails && (
                        // <>
                        <>
                            {accountDetails.twoFactorEnabled ? (
                                <div className="two-factor-status enabled">
                                    <p>Two Factor Authentification is Enabled</p>
                                    {isStaffRole(accountDetails.role) ? (
                                        <p className="staff-2fa-notice">
                                            Two-factor authentication is mandatory for staff accounts and cannot be disabled.
                                        </p>
                                    ) : (
                                        <button
                                            type="button"
                                            className="disable-2fa-button"
                                            onClick={handleDisable2FA}
                                            disabled={isDisabling2FA}
                                        >
                                            {isDisabling2FA ? "Disabling..." : "Disable 2FA"}
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="two-factor-status disabled">
                                    {isStaffRole(accountDetails.role) ? (
                                        <p className="staff-2fa-warning">
                                            Two-factor authentication is mandatory for staff accounts. Please set it up now.
                                        </p>
                                    ) : (
                                        <p>Two Factor Authentification is not Enabled</p>
                                    )}
                                    {!isSettingUp2FA ? (
                                        <button
                                            type="button"
                                            className="enable-2fa-button"
                                            onClick={handleSetup2FA}
                                        >
                                            {isStaffRole(accountDetails.role) ? "Set Up 2FA (Required)" : "Enable 2FA"}
                                        </button>
                                    ) : (
                                        <div className="two-factor-setup">
                                            <p>Scan this QR code with your authentificator app (Google Authentificator, Microsoft Authentificator, or Whatever.):</p>
                                            {qrCodeDataUri && (
                                                <div className="qr-code-container">
                                                    <img src={qrCodeDataUri} alt="2FA QR Code" className="qr-code" />
                                                </div>
                                            )}
                                            {twoFactorSecret && (
                                                <div className="secret-backup">
                                                    <p>Or enter this secret manually:</p>
                                                    <code className="secret-code">{twoFactorSecret}</code>
                                                </div>
                                            )}
                                            <div className="verification-input">
                                                <label htmlFor="verification-code">Enter the 6 digit code from your app:</label>
                                                <input
                                                    id="verification-code"
                                                    type="text"
                                                    value={verificationCode}
                                                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                                    placeholder="000000"
                                                    maxLength={6}
                                                    className="code-input"
                                                />
                                                <div className="verification-buttons">
                                                    <button
                                                        type="button"
                                                        className="verify-button"
                                                        onClick={handleVerify2FA}
                                                        disabled={isVerifying2FA || verificationCode.length !== 6}
                                                    >
                                                        {isVerifying2FA ? "Verifying..." : "Verify & Enable"}

                                                    </button>
                                                    {!isStaffRole(accountDetails.role) && (
                                                        <button
                                                            type="button"
                                                            className="cancel-setup-button"
                                                            onClick={() => {
                                                                setIsSettingUp2FA(false);
                                                                setQrCodeDataUri(null);
                                                                setTwoFactorSecret(null);
                                                                setVerificationCode("");
                                                                setError(null);
                                                            }}
                                                            disabled={isVerifying2FA}
                                                        >
                                                            Cancel
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>

                {accountDetails && !isStaffRole(accountDetails.role) && (
                    <div className="account-actions">
                        {!showDeleteConfirm ? (
                            <button
                                type="button"
                                className="delete-account-button"
                                onClick={() => setShowDeleteConfirm(true)}
                                disabled={isDeleting}
                            >
                                Delete Account
                            </button>
                        ) : (
                            <div className="delete-confirm">
                                <p>Are you sure you want to delete your account? This action cannot be undone.</p>
                                <div className="delete-confirm-buttons">
                                    <button
                                        type="button"
                                        className="confirm-delete-button"
                                        onClick={handleDeleteAccount}
                                        disabled={isDeleting}
                                    >
                                        {isDeleting ? "Deleting..." : "Yes, Delete Account"}
                                    </button>
                                    <button
                                        type="button"
                                        className="cancel-delete-button"
                                        onClick={() => {
                                            setShowDeleteConfirm(false);
                                            setError(null);
                                            // setError(falseView);
                                        }}
                                        disabled={isDeleting}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                        {/* )} */}
                    </div>
                )}
            </div>
        </main>
    );
};

export default AccountPage;




