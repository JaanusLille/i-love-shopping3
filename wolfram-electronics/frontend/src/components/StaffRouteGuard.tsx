// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

interface StaffRouteGuardProps {
    allowedRoles: string[];
    children: React.ReactNode;
}


const StaffRouteGuard: React.FC<StaffRouteGuardProps> = ({ allowedRoles, children }) => {
    const { user, isAuthenticated } = useAuth();

    if (!isAuthenticated || !user) {
        return <Navigate to="/login" replace />;
    }

    if (!allowedRoles.includes(user.role)) {
        return (
            <main className="access-denied-page">
                <div className="access-denied-container">
                    <h1>Access Denied</h1>
                    <p>You do not have permission to access this page.</p>
                    <p className="access-denied-hint">
                        Your account type (<strong>{user.role}</strong>) is not authorized for this subsystem.
                    </p>
                </div>
            </main>
        );
    }

    return <>{children}</>;
};

export default StaffRouteGuard;
