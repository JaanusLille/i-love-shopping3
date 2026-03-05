import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import { buildApiUrl } from "../../utils/apiConfig";
// import "./ManagementPage.css";
import "./UserManagementPage.css";
// WOLFRAM ELECTRONICS


// Olen otsustanud et teeme mitu halduse lehte, mitte ainult ühe suure


// interface Account {
//     id: number;
//     firstName: string;
//     lastName: string;
//     phoneNumber: string | null;
//     createdAt: string;
//     updatedAt: string;
//     twoFactorEnabled: boolean;
// }

interface UserAccount {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
    phoneNumber: string | null;
    role: string;
    createdAt: string;
    updatedAt: string;
    twoFactorEnabled: boolean;
}


// Tokkkkkkkkkenite error on nüüd lahendatud, nii et andmebaasi constraint ei ole enam olemas
// Klientie kontode haldus ja töötajate kontode haldus ei toimu samas kohas


interface EditingUser {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
    role: string;
}

const VALID_ROLES = [
    "ADMIN",
    "CUSTOMER_MANAGER",
    "PRODUCT_MANAGER",
    "ORDER_MANAGER",
    "REVIEW_MANAGER",
    "SALES",
    "SUPPORT",
    "CUSTOMER",
];

// WOLFRAM ELECTRONICS


// const ContactPageForWolframElectronics: React.FC = () => {
    // const [a, setA] = useState<ProductAccount[]>([]);
    // const [b, setB] = useState<SelectOption[]>([]);
    // const [ddddd, setDdddd] = useState<SelectOption[]>([]);
    // const [sss, setSss] = useState(true);
    // const { WolframElectronicsUser } = useAuth();
    // const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
    // const [email, setEmail] = useState("");
    // const [WolframElectronics, setWolframElectronics] = useState("");
    // const [attachments, setAttachments] = useState<File[]>([]);
    // const [isSubmitting, setIsSubmitting] = useState(false);
    // const [error, setError] = useState<string | null>(null);
    // const [elagu, setElagu] = useState<string | null>(null);

const ROLE_LABELS: Record<string, string> = {
    ADMIN: "Admin",
    CUSTOMER_MANAGER: "Customer Manager",
    PRODUCT_MANAGER: "Product Manager",
    ORDER_MANAGER: "Order Manager",
    REVIEW_MANAGER: "Review Manager",
    SALES: "Sales",
    SUPPORT: "Support",
    CUSTOMER: "Customer",
};

const UserManagementPage: React.FC = () => {
    const { accessToken, refreshAccessToken, logout } = useAuth();

    const [users, setUsers] = useState<UserAccount[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchInput, setSearchInput] = useState("");
    const [activeSearchTerm, setActiveSearchTerm] = useState("");
    // const [search, setSearch] = useState("");
    // const [activeSearch, setActiveSearch] = useState("");

    const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set());
    const [activeRoles, setActiveRoles] = useState<Set<string>>(new Set());

    type SortField = "name" | "email" | "role" | "createdAt";
    type SortDirection = "asc" | "desc";
    const [sortField, setSortField] = useState<SortField | null>(null);
    const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

    const PAGE_SIZE_OPTIONS = [10, 50, 100, 200];
    const [pageSize, setPageSize] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);

    const [editingUser, setEditingUser] = useState<EditingUser | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    const [showCreateModal, setShowCreateModal] = useState(false);
    // const [newUser, setNewUser] = useState({ firstName: "", lastName: "", email: "", role: "CUSTOMER" });
    const [newUser, setNewUser] = useState({ firstName: "", lastName: "", email: "", phoneNumber: "", role: "CUSTOMER" });
    const [isCreating, setIsCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [createSuccess, setCreateSuccess] = useState<string | null>(null);

    const [deletingUserId, setDeletingUserId] = useState<number | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [expandedUserId, setExpandedUserId] = useState<number | null>(null);

    const getToken = useCallback(async (): Promise<string | null> => {
        let token = accessToken;
        if (!token) {
            token = await refreshAccessToken();
        }
        return token;
    }, [accessToken, refreshAccessToken]);

    const fetchWithAuth = useCallback(async (url: string, options: RequestInit = {}): Promise<Response> => {
        let token = await getToken();
        if (!token) {
            throw new Error("Not authenticated");
        }

        const response = await fetch(url, {
            ...options,
            headers: {
                ...options.headers,
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json",
            },
        });

        if (response.status === 401) {
            token = await refreshAccessToken();
            if (!token) {
                logout();
                throw new Error("Session expired. Please log in again.");
            }
            return fetch(url, {
                ...options,
                headers: {
                    ...options.headers,
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
            });
        }

        return response;
    }, [getToken, refreshAccessToken, logout]);

    const fetchUsers = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetchWithAuth(buildApiUrl("admin/users"));

            if (!response.ok) {
                let errorMessage = " Failed to fetch users";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch {
                }
                throw new Error(errorMessage);
            }

            const data = await response.json();
            setUsers(data);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to load Users";
            setError(message);
        } finally {
            setIsLoading(false);
        }
    }, [fetchWithAuth]);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const roleCounts: Record<string, number> = {};
    for (const role of VALID_ROLES) {
        roleCounts[role] = users.filter(u => u.role === role).length;
    }

    const handleOpenCreateModal = () => {
        setNewUser({ firstName: "", lastName: "", email: "", phoneNumber: "", role: "CUSTOMER" });
        setCreateError(null);
        setCreateSuccess(null);
        setShowCreateModal(true);
    };

    const handleCreateUser = async () => {
        setIsCreating(true);
        setCreateError(null);
        setCreateSuccess(null);

        try {
            const response = await fetchWithAuth(
                buildApiUrl("admin/users"),
                {
                    // method: "GET",
                    method: "POST",
                    body: JSON.stringify({
                        firstName: newUser.firstName.trim(),
                        lastName: newUser.lastName.trim(),
                        email: newUser.email.trim(),
                        phoneNumber: newUser.phoneNumber.trim() || null,
                        role: newUser.role,
                    }),
                }
            );

            if (!response.ok) {
                let errorMessage = "Failed to create user";
                try {
                    const errorData = await response.json();
                    // errorMessage = errorData.message || errorData.error;
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch {
                }
                throw new Error(errorMessage);
            }

            setCreateSuccess("User account has beeen  created. A password setup email has been sent.");

            setTimeout(async () => {
                setShowCreateModal(false);
                setCreateSuccess(null);
                await fetchUsers();
            }, 2000);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to create user ";
            setCreateError(message);
        } finally {
            setIsCreating(false);
        }
    };

    const handleEditClick = (user: UserAccount) => {
        setEditingUser({
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phoneNumber: user.phoneNumber || "",
            role: user.role,
        });
        // setEditError(false);
        setEditError(null);
    };

    const handleEditSave = async () => {
        if (!editingUser) return;

        setIsSaving(true);
        setEditError(null);

        try {
            const response = await fetchWithAuth(
                buildApiUrl(`admin/users/${editingUser.id}`),
                {
                    method: "PUT",
                    body: JSON.stringify({
                        firstName: editingUser.firstName.trim(),
                        lastName: editingUser.lastName.trim(),
                        email: editingUser.email.trim(),
                        // phoneNumber: editingUser.phoneNumber.trim(),
                        phoneNumber: editingUser.phoneNumber.trim() || null,
                        role: editingUser.role,
                    }),
                }
            );
            // Me kasutame teist filtrit kui toodete leht

            if (!response.ok) {
                let errorMessage = "Failed to update user ";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || errorMessage;
                    // console.log(errorData);
                } catch {
                }
                throw new Error(errorMessage);
            }

            setEditingUser(null);
            await fetchUsers();
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to update user! ";
            setEditError(message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteClick = (userId: number) => {
        setDeletingUserId(userId);
    };

    const handleDeleteConfirm = async () => {
        if (deletingUserId === null) return;

        setIsDeleting(true);
        setError(null);

        try {
            const response = await fetchWithAuth(
                buildApiUrl(`admin/users/${deletingUserId}`),
                { method: "DELETE" }
            );

            if (!response.ok) {
                let errorMessage = " Failed to delete user!  ";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch {
                }
                throw new Error(errorMessage);
            }

            setDeletingUserId(null);
            await fetchUsers();
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to delete user.   ";
            setError(message);
        } finally {
            setIsDeleting(false);
        }
    };

    const formatDate = (dateString: string) => {
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {
            return dateString;
        }
    };






    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDirection(prev => prev === "asc" ? "desc" : "asc");
        } else {
            setSortField(field);
            setSortDirection("asc");
        }
        setCurrentPage(1);
    };

    const getSortIndicator = (field: SortField) => {
        if (sortField !== field) return "";
        return sortDirection === "asc" ? " ▲" : " ▼";
    };

    // Rolli valimine filtris
    const handleRoleToggle = (role: string) => {
        setSelectedRoles(prev => {
            const next = new Set(prev);
            if (next.has(role)) {
                next.delete(role);
            } else {
                next.add(role);
            }
            return next;
        });
    };

    const handleApplyFilters = () => {
        setActiveRoles(new Set(selectedRoles));
    //     setNewRoles(new Set());
        setCurrentPage(1);
    };




    // const handleClearFilters = () => {
    //     setSelectedRoles(new Set());
    //     setActiveRoles(new Set());
    //     setNewRoles(new Set());
    // };



    const handleClearFilters = () => {
        setSelectedRoles(new Set());
        setActiveRoles(new Set());
        setCurrentPage(1);
    };










    // Filtri rollide üksikasjad
    const filteredUsers = users.filter(user => {
        // console.log(filteredUsers);
        // Rollllidefilter
        if (activeRoles.size > 0 && !activeRoles.has(user.role)) {
            return false;
        }
        // Teksti järgi otsimine
        if (activeSearchTerm) {
            // console.log(activeSearchTerm);
            const term = activeSearchTerm.toLowerCase();
            // console.log(term);
            return (
                user.firstName.toLowerCase().includes(term) ||
                user.lastName.toLowerCase().includes(term) ||
                user.email.toLowerCase().includes(term) ||
                (ROLE_LABELS[user.role] || user.role).toLowerCase().includes(term)
            );
        }
        return true;
    });

    // Filtreeritud nimekiri
    const sortedUsers = [...filteredUsers].sort((a, b) => {
        if (!sortField) return 0;

        let comparison = 0;
        switch (sortField) {
            case "name": {
                const nameA = `${a.firstName} ${a.lastName}`.toLowerCase();
                const nameB = `${b.firstName} ${b.lastName}`.toLowerCase();
                comparison = nameA.localeCompare(nameB);
                break;
            }
            case "email":
                comparison = a.email.toLowerCase().localeCompare(b.email.toLowerCase());
                break;
            case "role":
                comparison = a.role.localeCompare(b.role);
                break;
            case "createdAt":
                comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
                break;
        }

        return sortDirection === "asc" ? comparison : -comparison;
    });

    // Leheküljenumbrid
    const totalPages = Math.max(1, Math.ceil(sortedUsers.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * pageSize;
    const paginatedUsers = sortedUsers.slice(startIndex, startIndex + pageSize);

    // console.log(totalPages);
    // console.log(safePage);
    // console.log(startIndex);
    // console.log(paginatedUsers);
    // console.log(pageSize);



// -----------------------------------------------------------------------
// -----------------------------------------------------------------------
// -----------------------------------------------------------------------
// -----------------------------------------------------------------------
// -----------------------------------------------------------------------
// -----------------------------------------------------------------------




    const handlePageSizeChange = (newSize: number) => {
        setPageSize(newSize);
        // setCurrentPage(0);
        setCurrentPage(1);
    };

    const getRoleBadgeClass = (role: string) => {
        switch (role) {
            case "ADMIN": return "um-role-badge admin";
            case "CUSTOMER": return "um-role-badge customer";
            default: return "um-role-badge staff";
        }
    };











    
    return (
        <main className="user-management-page">
            <div className="um-container">
                <div className="um-header">
                    <h1>Staff Management</h1>
                    <p>View, edit, and manage all user accounts. Assign roles to staff, admins, and customers.</p>
                </div>

                {error && (
                    <div className="um-error">
                        <p>{error}</p>
                        <button onClick={fetchUsers} className="um-retry-button">Retry</button>
                    </div>
                )}





                {/*  */}
                {/*  */}
                <div className="um-toolbar">
                    <form className="um-search" onSubmit={(e) => { e.preventDefault(); setActiveSearchTerm(searchInput); setCurrentPage(1); }}>
                        <input
                            type="text"
                            placeholder="Search by name, email, or role..."
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            className="um-search-input"
                        />
                        <button type="submit" className="um-search-button">
                            Search
                        </button>
                        {activeSearchTerm && (
                            <button
                                className="um-search-clear"
                                onClick={() => { setSearchInput(""); setActiveSearchTerm(""); setCurrentPage(1); }}
                                type="button"
                            >
                                Clear
                            </button>
                        )}











                    </form>
                    <div className="um-stats">
                        <span className="um-count">
                            {filteredUsers.length} {filteredUsers.length === 1 ? "user" : "users"}
                            {(activeSearchTerm || activeRoles.size > 0) && ` found`}
                        </span>
                        <button onClick={handleOpenCreateModal} className="um-create-button" type="button">
                            + Create User
                        </button>
                        <button onClick={fetchUsers} className="um-refresh-button" disabled={isLoading}>
                            {isLoading ? "Loading..." : "Refresh"}
                        </button>
                    </div>
                </div>
                {/*  */}
                {/*  */}










                <div className="um-filter-panel">
                    <div className="um-filter-section">
                        <h3>Filter by Role</h3>
                        <div className="um-filter-options">
                            {VALID_ROLES.map(role => (
                                <label key={role} className="um-filter-checkbox">
                                    <input
                                        type="checkbox"
                                        checked={selectedRoles.has(role)}
                                        onChange={() => handleRoleToggle(role)}
                                    />
                                    <span className="um-filter-label">
                                        {ROLE_LABELS[role] || role}
                                    </span>
                                    <span className="um-filter-count">({roleCounts[role] || 0})</span>
                                </label>
                            ))}
                        </div>
                    </div>
                    <div className="um-filter-actions">
                        <button onClick={handleApplyFilters} className="um-filter-apply" type="button">
                            Apply Filters
                        </button>
                        {(selectedRoles.size > 0 || activeRoles.size > 0) && (
                            <button onClick={handleClearFilters} className="um-filter-clear" type="button">
                                Clear all filters
                            </button>
                        )}
                    </div>
                </div>

                {isLoading && users.length === 0 ? (
                    <div className="um-loading">Loading user accounts...</div>
                ) : filteredUsers.length === 0 ? (
                    <div className="um-empty">
                        {activeSearchTerm || activeRoles.size > 0
                            ? "No users match your search or filters."
                            : "No user accounts found."
                        }
                    </div>
                ) : (
                    <div className="um-table-wrapper">
                        <table className="um-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th className="um-th-sortable" onClick={() => handleSort("name")}>
                                        Name{getSortIndicator("name")}
                                    </th>
                                    <th className="um-th-sortable" onClick={() => handleSort("email")}>
                                        Email{getSortIndicator("email")}
                                    </th>
                                    <th className="um-th-sortable" onClick={() => handleSort("role")}>
                                        Role{getSortIndicator("role")}
                                    </th>
                                    <th>2FA</th>
                                    <th className="um-th-sortable" onClick={() => handleSort("createdAt")}>
                                        Created{getSortIndicator("createdAt")}
                                    </th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedUsers.map((user, index) => (
                                    <React.Fragment key={user.id}>
                                        <tr
                                            className={expandedUserId === user.id ? "um-row-expanded" : ""}
                                            onClick={() => setExpandedUserId(
                                                expandedUserId === user.id ? null : user.id
                                            )}
                                        >
                                            <td className="um-cell-row-number">{startIndex + index + 1}</td>
                                            <td className="um-cell-name">
                                                {user.firstName} {user.lastName}
                                            </td>
                                            <td className="um-cell-email">{user.email}</td>
                                            <td className="um-cell-role">
                                                <span className={getRoleBadgeClass(user.role)}>
                                                    {ROLE_LABELS[user.role] || user.role}
                                                </span>
                                            </td>
                                            <td className="um-cell-2fa">
                                                <span className={`um-2fa-badge ${user.twoFactorEnabled ? "enabled" : "disabled"}`}>
                                                    {user.twoFactorEnabled ? "On" : "Off"}
                                                </span>
                                            </td>
                                            <td className="um-cell-date">{formatDate(user.createdAt)}</td>
                                            <td className="um-cell-actions" onClick={(e) => e.stopPropagation()}>
                                                <button
                                                    className="um-action-edit"
                                                    onClick={() => handleEditClick(user)}
                                                    title="Edit user"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    className="um-action-delete"
                                                    onClick={() => handleDeleteClick(user.id)}
                                                    title="Delete user"
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>








                                        {expandedUserId === user.id && (
                                            <tr className="um-expanded-row">
                                                <td colSpan={7}>
                                                    <div className="um-expanded-details">
                                                        <div className="um-detail-item">
                                                            <span className="um-detail-label">Phone:</span>
                                                            <span className="um-detail-value">{user.phoneNumber || "Not provided"}</span>
                                                        </div>
                                                        <div className="um-detail-item">
                                                            <span className="um-detail-label">Last Updated:</span>
                                                            <span className="um-detail-value">{formatDate(user.updatedAt)}</span>
                                                        </div>
                                                        <div className="um-detail-item">
                                                            <span className="um-detail-label">2FA Status:</span>
                                                            <span className="um-detail-value">
                                                                {user.twoFactorEnabled ? "Enabled" : "Not enabled"}
                                                            </span>
                                                        </div>
                                                        <div className="um-detail-item">
                                                            <span className="um-detail-label">Role:</span>
                                                            <span className="um-detail-value">{ROLE_LABELS[user.role] || user.role}</span>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {sortedUsers.length > 0 && (
                    <div className="um-pagination">
                        <div className="um-pagination-size">
                            <span>Show</span>
                            <select
                                value={pageSize}
                                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                                className="um-page-size-select"
                            >
                                {PAGE_SIZE_OPTIONS.map(size => (
                                    <option key={size} value={size}>{size}</option>
                                ))}
                            </select>
                            <span>per page</span>
                        </div>

                        <div className="um-pagination-info">
                            {startIndex + 1}–{Math.min(startIndex + pageSize, sortedUsers.length)} of {sortedUsers.length}
                        </div>

                        <div className="um-pagination-pages">
                            <button
                                className="um-page-button"
                                onClick={() => setCurrentPage(1)}
                                disabled={safePage === 1}
                                title="First page"
                            >
                                ««
                            </button>
                            <button
                                className="um-page-button"
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={safePage === 1}
                                title="Previous page"
                            >
                                «
                            </button>

                            {Array.from({ length: totalPages }, (_, i) => i + 1)
                                .filter(page => {
                                    if (page === 1 || page === totalPages) return true;
                                    if (Math.abs(page - safePage) <= 2) return true;
                                    return false;
                                })
                                .reduce<(number | "ellipsis")[]>((acc, page, idx, arr) => {
                                    if (idx > 0 && page - (arr[idx - 1] as number) > 1) {
                                        acc.push("ellipsis");
                                    }
                                    acc.push(page);
                                    return acc;
                                }, [])
                                .map((item, idx) =>
                                    item === "ellipsis" ? (
                                        <span key={`ellipsis-${idx}`} className="um-page-ellipsis">…</span>
                                    ) : (
                                        <button
                                            key={item}
                                            className={`um-page-button ${item === safePage ? "active" : ""}`}
                                            onClick={() => setCurrentPage(item as number)}
                                        >
                                            {item}
                                        </button>
                                    )
                                )
                            }

                            <button
                                className="um-page-button"
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={safePage === totalPages}
                                title="Next page"
                            >
                                »
                            </button>
                            <button
                                className="um-page-button"
                                onClick={() => setCurrentPage(totalPages)}
                                disabled={safePage === totalPages}
                                title="Last page"
                            >
                                »»
                            </button>
                        </div>
                    </div>
                )}

                {editingUser && (
                    <div className="um-modal-overlay" onClick={() => !isSaving && setEditingUser(null)}>
                        <div className="um-modal" onClick={(e) => e.stopPropagation()}>
                            <h2>Edit User</h2>

                            {editError && (
                                <div className="um-modal-error">
                                    <p>{editError}</p>
                                </div>
                            )}

                            <div className="um-modal-form">
                                <div className="um-modal-field">
                                    <label htmlFor="edit-firstName">First Name</label>
                                    <input
                                        id="edit-firstName"
                                        type="text"
                                        value={editingUser.firstName}
                                        onChange={(e) => setEditingUser({
                                            ...editingUser,
                                            firstName: e.target.value,
                                        })}
                                        disabled={isSaving}
                                    />
                                </div>
                                <div className="um-modal-field">
                                    <label htmlFor="edit-lastName">Last Name</label>
                                    <input
                                        id="edit-lastName"
                                        type="text"
                                        value={editingUser.lastName}
                                        onChange={(e) => setEditingUser({
                                            ...editingUser,
                                            lastName: e.target.value,
                                        })}
                                        disabled={isSaving}
                                    />

                                                    {/* 
                // """"""""""""""""""""""""""""""""""""""""""""
                // 22222222222222222222222222222222222222222222222222222
                // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
                // ÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖÖ
                 */}


                                </div>
                                <div className="um-modal-field">
                                    <label htmlFor="edit-email">Email</label>
                                    <input
                                        id="edit-email"
                                        type="email"
                                        value={editingUser.email}
                                        onChange={(e) => setEditingUser({
                                            ...editingUser,
                                            email: e.target.value,
                                        })}
                                        disabled={isSaving}
                                    />
                                </div>
                                <div className="um-modal-field">
                                    <label htmlFor="edit-phone">Phone Number</label>
                                    <input
                                        id="edit-phone"
                                        type="text"
                                        value={editingUser.phoneNumber}
                                        onChange={(e) => setEditingUser({
                                            ...editingUser,
                                            phoneNumber: e.target.value,
                                        })}
                                        placeholder="Not provided"
                                        disabled={isSaving}
                                    />
                                </div>
                                <div className="um-modal-field">
                                    <label htmlFor="edit-role">Role</label>
                                    <select
                                        id="edit-role"
                                        value={editingUser.role}
                                        onChange={(e) => setEditingUser({
                                            ...editingUser,
                                            role: e.target.value,
                                        })}
                                        disabled={isSaving}
                                        className="um-role-select"
                                    >
                                        {VALID_ROLES.map(role => (
                                            <option key={role} value={role}>
                                                {ROLE_LABELS[role] || role}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="um-modal-actions">
                                <button
                                    className="um-modal-save"
                                    onClick={handleEditSave}
                                    disabled={isSaving}
                                >
                                    {isSaving ? "Saving..." : "Save Changes"}
                                </button>
                                <button
                                    className="um-modal-cancel"
                                    onClick={() => setEditingUser(null)}
                                    disabled={isSaving}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {deletingUserId !== null && (
                    <div className="um-modal-overlay" onClick={() => !isDeleting && setDeletingUserId(null)}>
                        <div className="um-modal um-modal-delete" onClick={(e) => e.stopPropagation()}>
                            <h2>Delete User Account</h2>
                            <p className="um-delete-warning">
                                Are you sure you want to delete this user account?
                                This action cannot be undone.
                            </p>
                            <div className="um-modal-actions">
                                <button
                                    className="um-modal-delete-confirm"
                                    onClick={handleDeleteConfirm}
                                    disabled={isDeleting}
                                >
                                    {isDeleting ? "Deleting..." : "Yes, Delete Account"}
                                </button>
                                <button
                                    className="um-modal-cancel"
                                    onClick={() => setDeletingUserId(null)}
                                    disabled={isDeleting}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}
                

                {/* 
                // """"""""""""""""""""""""""""""""""""""""""""
                // 22222222222222222222222222222222222222222222222222222
                // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
                // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ
                 */}

                {showCreateModal && (
                    <div className="um-modal-overlay" onClick={() => !isCreating && !createSuccess && setShowCreateModal(false)}>
                        <div className="um-modal" onClick={(e) => e.stopPropagation()}>
                            <h2>Create User Account</h2>
                            <p className="um-create-info">
                                A password setup email will be sent to the user automatically.
                                Staff roles will require mandatory 2FA setup on first login.
                            </p>

                            {createError && (
                                <div className="um-modal-error">
                                    <p>{createError}</p>
                                </div>
                            )}

                            {createSuccess && (
                                <div className="um-modal-success">
                                    <p>{createSuccess}</p>
                                </div>
                            )}

                            <div className="um-modal-form">
                                <div className="um-modal-field">
                                    <label htmlFor="create-firstName">First Name</label>
                                    <input
                                        id="create-firstName"
                                        type="text"
                                        value={newUser.firstName}
                                        onChange={(e) => setNewUser({
                                            ...newUser,
                                            firstName: e.target.value,
                                        })}
                                        disabled={isCreating || !!createSuccess}
                                        placeholder="First name"
                                    />
                                </div>
                                <div className="um-modal-field">
                                    <label htmlFor="create-lastName">Last Name</label>
                                    <input
                                        id="create-lastName"
                                        type="text"
                                        value={newUser.lastName}
                                        onChange={(e) => setNewUser({
                                            ...newUser,
                                            lastName: e.target.value,
                                        })}
                                        disabled={isCreating || !!createSuccess}
                                        placeholder="Last name"
                                    />
                                </div>
                                <div className="um-modal-field">
                                    <label htmlFor="create-email">Email</label>
                                    <input
                                        id="create-email"
                                        type="email"
                                        value={newUser.email}
                                        onChange={(e) => setNewUser({
                                            ...newUser,
                                            email: e.target.value,
                                        })}
                                        disabled={isCreating || !!createSuccess}
                                        placeholder="user@example.com"
                                    />
                                </div>
                                <div className="um-modal-field">
                                    <label htmlFor="create-phone">Phone Number (optional)</label>
                                    <input
                                        id="create-phone"
                                        type="text"
                                        value={newUser.phoneNumber}
                                        onChange={(e) => setNewUser({
                                            ...newUser,
                                            phoneNumber: e.target.value,
                                        })}
                                        disabled={isCreating || !!createSuccess}
                                        placeholder="Optional"
                                    />
                                </div>
                                <div className="um-modal-field">
                                    <label htmlFor="create-role">Role</label>
                                    <select
                                        id="create-role"
                                        value={newUser.role}
                                        onChange={(e) => setNewUser({
                                            ...newUser,
                                            role: e.target.value,
                                        })}
                                        disabled={isCreating || !!createSuccess}
                                        className="um-role-select"
                                    >
                                        {VALID_ROLES.map(role => (
                                            <option key={role} value={role}>
                                                {ROLE_LABELS[role] || role}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {!createSuccess && (
                                <div className="um-modal-actions">
                                    <button
                                        className="um-modal-create-confirm"
                                        onClick={handleCreateUser}
                                        disabled={isCreating || !newUser.firstName.trim() || !newUser.lastName.trim() || !newUser.email.trim()}
                                    >
                                        {isCreating ? "Creating..." : "Create Account"}
                                    </button>
                                    <button
                                        className="um-modal-cancel"
                                        onClick={() => setShowCreateModal(false)}
                                        disabled={isCreating}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
};

export default UserManagementPage;



// Teeme hiljem kommentaaride cleanupi









// </div>
// <div className="um-modal-field">
//     <label htmlFor="create-phone">Phone Number (optional)</label>
//     <input
//         id="create-phone"
//         type="text"
//         value={newUser.phoneNumber}
//         onChange={(e) => setNewUser({
//             ...newUser,
//             phoneNumber: e.target.value,
//         })}
//         disabled={isCreating || !!createSuccess}
//         placeholder="Optional"
//     />
// </div>
// <div className="um-modal-field">
//     <label htmlFor="create-role">Role</label>
//     <select
//         id="create-role"
//         value={newUser.role}
//         onChange={(e) => setNewUser({
//             ...newUser,
//             role: e.target.value,
//         })}
//         disabled={isCreating || !!createSuccess}
//         className="um-role-select"
//     ></select>













//         </form>
//     <div className="um-stats">
//         <span className="um-count">
//             {filteredUsers.length} {filteredUsers.length === 1 ? "user" : "users"}
//             {(activeSearchTerm || activeRoles.size > 0) && ` found`}
//         </span>
//         <button onClick={handleOpenCreateModal} className="um-create-button" type="button">
//             + Create User
//         </button>
//         <button onClick={fetchUsers} className="um-refresh-button" disabled={isLoading}>
//             {isLoading ? "Loading..." : "Refresh"}
//         </button>
//     </div>
// </div>