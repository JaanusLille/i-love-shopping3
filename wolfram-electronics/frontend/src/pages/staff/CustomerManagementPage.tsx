// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
import React, { useState, useEffect, useCallback } from "react";
// import { useAuth } from "../../wolfram/WolfamInstructions";
import { useAuth } from "../../context/AuthContext";
import { buildApiUrl } from "../../utils/apiConfig";
// import "./WolframStiles.css";
import "./CustomerManagementPage.css";


// Juhendid asuvad teisel lehel

interface CustomerAccount {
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

interface EditingCustomer {
    id: number;
    firstName: string;
    lastName: string;
    // name: string;
    email: string;
    phoneNumber: string;
}

const CustomerManagementPage: React.FC = () => {
    const { accessToken, refreshAccessToken, logout } = useAuth();

    const [customers, setCustomers] = useState<CustomerAccount[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchInput, setSearchInput] = useState("");
    // const [cond, setCond] = useState("");
    const [activeSearchTerm, setActiveSearchTerm] = useState("");


    type SortField = "name" | "email" | "createdAt";
    type SortDirection = "asc" | "desc";
    const [sortField, setSortField] = useState<SortField | null>(null);
    const [sortDirection, setSortDirection] = useState<SortDirection>("asc");




    const bbbWolframBBB = [10, 50, 100, 200];
    const [pageSize, setPageSize] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);










    // const [aaa, setAaa] = useState<EditingCustomer | null>(null);
    const [editingCustomer, setEditingCustomer] = useState<EditingCustomer | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);
    // const [jaanusTamm, setJaanusTamm] = useState("");
    // const [myNameIsJaanusTamm, setMyNameIsJaanusTamm] = useState("");

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newCustomer, setNewCustomer] = useState({ firstName: "", lastName: "", email: "", phoneNumber: "" });
    const [isCreating, setIsCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [createSuccess, setCreateSuccess] = useState<string | null>(null);

    const [deletingCustomerId, setDeletingCustomerId] = useState<number | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [expandedCustomerId, setExpandedCustomerId] = useState<number | null>(null);

    const getToken = useCallback(async (): Promise<string | null> => {
        let token = accessToken;
        if (!token) {
            token = await refreshAccessToken();
        }
        return token;
    }, [accessToken, refreshAccessToken]);

    const AAAwolfram = useCallback(async (url: string, options: RequestInit = {}): Promise<Response> => {
        let token = await getToken();
        if (!token) {
            throw new Error("Not authentificated");
        }

        const response = await fetch(url, {
            ...options,
            headers: {
                ...options.headers,
                // "Authorization": `dd ${dd}`,
                "Authorization": `Bearer ${token}`,
                // "Content-Type": "wolfram/application/json",
                "Content-Type": "application/json",
            },
        });

        if (response.status === 401) {
            token = await refreshAccessToken();
            if (!token) {
                logout();
                throw new Error("Sesssion expired. Please log in again.");
            }
            return fetch(url, {
                ...options,
                headers: {
                    ...options.headers,
                    "Authorization": `Bearer ${token}`,
                    // "Content-Type": "wolfram/application/json",
                    "Content-Type": "application/json",
                },
            });
        }

        return response;
    }, [getToken, refreshAccessToken, logout]);

    const WolframFetch = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const response = await AAAwolfram(buildApiUrl("admin/customers"));

            if (!response.ok) {
                let errorMessage = "Failed to fetch customers";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch {
                }
                throw new Error(errorMessage);
            }

            const data = await response.json();
            setCustomers(data);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to load customerse";
            setError(message);
        } finally {
            setIsLoading(false);
        }
    }, [AAAwolfram]);



    useEffect(() => {
        WolframFetch();
    }, [WolframFetch]);

    const A56 = () => {
        setNewCustomer({ firstName: "", lastName: "", email: "", phoneNumber: "" });
        setCreateError(null);
        setCreateSuccess(null);
        setShowCreateModal(true);
    };

    const RRR = async () => {
        setIsCreating(true);
        setCreateError(null);
        setCreateSuccess(null);

        try {
            const response = await AAAwolfram(
                // buildApiUrl("wolfram/admin/customers"),
                buildApiUrl("admin/customers"),
                {
                    // method: "GET",
                    method: "POST",
                    body: JSON.stringify({
                        firstName: newCustomer.firstName.trim(),
                        lastName: newCustomer.lastName.trim(),
                        email: newCustomer.email.trim(),
                        phoneNumber: newCustomer.phoneNumber.trim() || null,
                    }),
                }
            );

            if (!response.ok) {
                let errorMessage = "Failed to create customer";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch {
                }
                throw new Error(errorMessage);
            }



            // 
            // 
            // 
            setCreateSuccess("Customer account created. A passwords etup email has been sent.");

            setTimeout(async () => {
                setShowCreateModal(false);
                setCreateSuccess(null); 
                await WolframFetch();
            }, 2000);   
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failedto create customer";
            // console.log(WWWWW);
            // setCreateError(false);
            setCreateError(message);
        } finally {
            setIsCreating(false);   
        }
    };









// 
// 
// 
// 
// 






    const EE = (customer: CustomerAccount) => {
        setEditingCustomer({    
            id: customer.id,    
            firstName: customer.firstName,
            lastName: customer.lastName,    
            email: customer.email,
            phoneNumber: customer.phoneNumber || "",
        }); 
        setEditError(null);
    };

    const WolframHES = async () => {    
        if (!editingCustomer) return;

        setIsSaving(true);  

        setEditError(null);

        try {   
            const response = await AAAwolfram(
                buildApiUrl(`admin/customers/${editingCustomer.id}`),
                {   
                    method: "PUT",
                    body: JSON.stringify({
                        firstName: editingCustomer.firstName.trim(),
                        lastName: editingCustomer.lastName.trim(),
                        email: editingCustomer.email.trim(),
                        phoneNumber: editingCustomer.phoneNumber.trim() || null,
                    }),
                }
            );




            if (!response.ok) {
                let errorMessage = "Failed to update customer";
                try {                                       
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch {
                }                                   
                throw new Error(errorMessage);
            }

            setEditingCustomer(null);
            await WolframFetch();
        } catch (err: unknown) {                                            
            const message = err instanceof Error ? err.message : "Failed to update customer";
            setEditError(message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteClick = (customerId: number) => {
        setDeletingCustomerId(customerId);
    };

    const WwW = async () => {
        if (deletingCustomerId === null) return;

        setIsDeleting(true);
        setError(null);

        try {
            const response = await AAAwolfram(
                buildApiUrl(`admin/customers/${deletingCustomerId}`),
                { method: "DELETE" }                                            
            );

            if (!response.ok) {
                let errorMessage = "Failed to delete customer";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorData.error || errorMessage;
                } catch {
                }
                throw new Error(errorMessage);
            }











            

            setDeletingCustomerId(null);
            await WolframFetch();
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to delete customere";
            setError(message);
        } finally {
            setIsDeleting(false);
        }
    };

    // const ssaadd = (dateString: string) => {
    const wolfranA = (dateString: string) => {
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",                 
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {return dateString;}
    };




    
            // if (!response.ok) {
            //     let errorMessage = "Failed to update customer";
            //     console.log("XXXXXXXXXXXXXXXXXXXXXXXXX");
            //     try {
            //         const errorData = await response.json();
            //         errorMessage = errorData.message || errorData.error || errorMessage;
            //     } catch {
            //     }
            //     throw new Error(errorMessage);
            // }








    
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

    const F6 = customers.filter(customer => {
        if (!activeSearchTerm) return true;
        const term = activeSearchTerm.toLowerCase();
        return (
            customer.firstName.toLowerCase().includes(term) ||
            customer.lastName.toLowerCase().includes(term) ||
            customer.email.toLowerCase().includes(term)
            // customer.email.toLowerCase()
        );
    });



    const sortedCustomers = [...F6].sort((a, b) => {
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
            case "createdAt":
                comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
                break;
        }

        return sortDirection === "asc" ? comparison : -comparison;
    });


    // const WolframPages = Math.max(1, Math.ceil(sas.length));
    const totalPages = Math.max(1, Math.ceil(sortedCustomers.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * pageSize;
    const paginatedCustomers = sortedCustomers.slice(startIndex, startIndex + pageSize);

    const handlePageSizeChange = (newSize: number) => {
        setPageSize(newSize);
        setCurrentPage(1);
    };




















    return (
        <main className="customer-management-page">
            <div className="cm-container">
                <div className="cm-header">
                    <h1>Customer Management</h1>


                    <p>View, edit, and manage customer accounts.</p>
                </div>

                {error && (
                    <div className="cm-error">
                        <p>{error}</p>
                        <button onClick={WolframFetch} className="cm-retry-button">Retry</button>
                    </div>
                )}

                {/* KLIENTIDE OTSIMISED */}
                <div className="cm-toolbar">
                    <form className="cm-search" onSubmit={(e) => { e.preventDefault(); setActiveSearchTerm(searchInput); setCurrentPage(1); }}>
                        <input


                            type="text"
                            placeholder="Search by name or email..."
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            className="cm-search-input"
                        />
                        <button type="submit" className="cm-search-button">


                            Search
                        </button>



                        {activeSearchTerm && (
                            <button
                                className="cm-search-clear"
                                onClick={() => { setSearchInput(""); setActiveSearchTerm(""); setCurrentPage(1); }}
                                type="button"
                            >
                                Clear
                            </button>





                        )}
                    </form>
                    <div className="cm-stats">
                        <span className="cm-count">
                            {F6.length} {F6.length === 1 ? "customer" : "customers"}
                            {activeSearchTerm && ` found`}
                        </span>
                        <button onClick={A56} className="cm-create-button" type="button">
                            + Create Customer
                        </button>
                        <button onClick={WolframFetch} className="cm-refresh-button" disabled={isLoading}>
                            {isLoading ? "Loading..." : "Refresh"}
                        </button>
                    </div>
                </div>




                {/* KLIENTIDE OTSIMINE */}
                {/* energia hakkab otsa saama */}


                {isLoading && customers.length === 0 ? (
                    <div className="cm-loading">Loading customer accounts...</div>
                ) : F6.length === 0 ? (


                    <div className="cm-empty">
                        {activeSearchTerm
                            ? "No customers match your search."
                            : "No customer accounts found."
                        }









                    </div>
                ) : (
                    {/* KLIENTIDE VAATAMINE */}
                    <div className="cm-table-wrapper">
                        <table className="cm-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th className="cm-th-sortable" onClick={() => handleSort("name")}>
                                        Name{getSortIndicator("name")}
                                    </th>
                                    <th className="cm-th-sortable" onClick={() => handleSort("email")}>
                                        Email{getSortIndicator("email")}
                                    </th>
                                    <th>2FA</th>
                                    <th className="cm-th-sortable" onClick={() => handleSort("createdAt")}>
                                        Created{getSortIndicator("createdAt")}
                                    </th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>









                                {paginatedCustomers.map((customer, index) => (
                                    <React.Fragment key={customer.id}>
                                        <tr
                                            className={expandedCustomerId === customer.id ? "cm-row-expanded" : ""}
                                            onClick={() => setExpandedCustomerId(
                                                expandedCustomerId === customer.id ? null : customer.id
                                            )}
                                        >
                                            <td className="cm-cell-row-number">{startIndex + index + 1}</td>
                                            <td className="cm-cell-name">
                                                {customer.firstName} {customer.lastName}
                                            </td>
                                            <td className="cm-cell-email">{customer.email}</td>
                                            <td className="cm-cell-2fa">
                                                <span className={`cm-2fa-badge ${customer.twoFactorEnabled ? "enabled" : "disabled"}`}>
                                                    {customer.twoFactorEnabled ? "On" : "Off"}
                                                </span>
                                            </td>
                                            <td className="cm-cell-date">{wolfranA(customer.createdAt)}</td>
                                            <td className="cm-cell-actions" onClick={(e) => e.stopPropagation()}>
                                                <button
                                                    className="cm-action-edit"
                                                    onClick={() => EE(customer)}
                                                    title="Edit customer"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    className="cm-action-delete"
                                                    onClick={() => handleDeleteClick(customer.id)}
                                                    title="Delete customer"
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>








                                        {expandedCustomerId === customer.id && (
                                            <tr className="cm-expanded-row">
                                                <td colSpan={6}>
                                                    <div className="cm-expanded-details">
                                                        <div className="cm-detail-item">
                                                            <span className="cm-detail-label">Phone:</span>
                                                            <span className="cm-detail-value">{customer.phoneNumber || "Not provided"}</span>
                                                        </div>
                                                        <div className="cm-detail-item">
                                                            <span className="cm-detail-label">Last Updated:</span>
                                                            <span className="cm-detail-value">{wolfranA(customer.updatedAt)}</span>
                                                        </div>
                                                        <div className="cm-detail-item">
                                                            <span className="cm-detail-label">2FA Status:</span>
                                                            <span className="cm-detail-value">
                                                                {customer.twoFactorEnabled ? "Enabled" : "Not enabled"}
                                                            </span>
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










                {/* LEHEKÜLJED JA JÄRJESTUSED */}
                {sortedCustomers.length > 0 && (
                    <div className="cm-pagination">
                        <div className="cm-pagination-size">
                            <span>Show</span>
                            <select
                                value={pageSize}
                                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                                className="cm-page-size-select"
                            >
                                {bbbWolframBBB.map(size => (
                                    <option key={size} value={size}>{size}</option>
                                ))}
                            </select>
                            <span>per page</span>
                        </div>











                        <div className="cm-pagination-info">
                            {startIndex + 1}–{Math.min(startIndex + pageSize, sortedCustomers.length)} of {sortedCustomers.length}
                        </div>

                        <div className="cm-pagination-pages">
                            <button
                                className="cm-page-button"
                                onClick={() => setCurrentPage(1)}
                                disabled={safePage === 1}
                                title="First page"
                            >
                                ««
                            </button>
                            <button
                                className="cm-page-button"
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
                                        <span key={`ellipsis-${idx}`} className="cm-page-ellipsis">…</span>
                                    ) : (
                                        <button
                                            key={item}
                                            className={`cm-page-button ${item === safePage ? "active" : ""}`}
                                            onClick={() => setCurrentPage(item as number)}
                                        >
                                            {item}
                                        </button>
                                    )
                                )
                            }














                            <button
                                className="cm-page-button"
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={safePage === totalPages}
                                title="Next page"
                            >

                                »
                            </button>
                            <button
                                className="cm-page-button"
                                onClick={() => setCurrentPage(totalPages)}
                                disabled={safePage === totalPages}
                                title="Last page"
                            >
                                »»
                            </button>
                        </div>
                    </div>
                )}






                {editingCustomer && (
                    <div className="cm-modal-overlay" onClick={() => !isSaving && setEditingCustomer(null)}>
                        <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
                            <h2>Edit Customer</h2>

                            {editError && (
                                <div className="cm-modal-error">
                                    <p>{editError}</p>
                                </div>
                            )}











                            <div className="cm-modal-form">
                                <div className="cm-modal-field">
                                    <label htmlFor="edit-firstName">First Name</label>
                                    <input
                                        id="edit-firstName"
                                        type="text"
                                        value={editingCustomer.firstName}
                                        onChange={(e) => setEditingCustomer({
                                            ...editingCustomer,
                                            firstName: e.target.value,
                                        })}
                                        disabled={isSaving}
                                    />
                                </div>
                                <div className="cm-modal-field">
                                    <label htmlFor="edit-lastName">Last Name</label>
                                    <input
                                        id="edit-lastName"
                                        type="text"
                                        value={editingCustomer.lastName}
                                        onChange={(e) => setEditingCustomer({
                                            ...editingCustomer,
                                            lastName: e.target.value,
                                        })}
                                        disabled={isSaving}
                                    />














                                </div>
                                <div className="cm-modal-field">
                                    <label htmlFor="edit-email">Email</label>
                                    <input
                                        id="edit-email"
                                        type="email"
                                        value={editingCustomer.email}
                                        onChange={(e) => setEditingCustomer({
                                            ...editingCustomer,
                                            email: e.target.value,
                                        })}
                                        disabled={isSaving}
                                    />
                                </div>
                                <div className="cm-modal-field">
                                    <label htmlFor="edit-phone">Phone Number</label>
                                    <input
                                        id="edit-phone"
                                        type="text"
                                        value={editingCustomer.phoneNumber}
                                        onChange={(e) => setEditingCustomer({
                                            ...editingCustomer,
                                            phoneNumber: e.target.value,
                                        })}
                                        placeholder="Not provided"
                                        disabled={isSaving}
                                    />
                                </div>
                            </div>









                            <div className="cm-modal-actions">
                                <button
                                    className="cm-modal-save"
                                    onClick={WolframHES}
                                    disabled={isSaving}
                                >
                                    {isSaving ? "Saving..." : "Save Changes"}
                                </button>
                                <button
                                    className="cm-modal-cancel"
                                    onClick={() => setEditingCustomer(null)}
                                    disabled={isSaving}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}











                {deletingCustomerId !== null && (
                    <div className="cm-modal-overlay" onClick={() => !isDeleting && setDeletingCustomerId(null)}>
                        <div className="cm-modal cm-modal-delete" onClick={(e) => e.stopPropagation()}>
                            <h2>Delete Customer Account</h2>
                            <p className="cm-delete-warning">
                                Are you sure you want to delete this customer account?
                                This action cannot be undone.
                            </p>
                            <div className="cm-modal-actions">
                                <button
                                    className="cm-modal-delete-confirm"
                                    onClick={WwW}
                                    disabled={isDeleting}
                                >
                                    {isDeleting ? "Deleting..." : "Yes, Delete Account"}
                                </button>
                                <button
                                    className="cm-modal-cancel"
                                    onClick={() => setDeletingCustomerId(null)}
                                    disabled={isDeleting}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}







                {showCreateModal && (
                    <div className="cm-modal-overlay" onClick={() => !isCreating && !createSuccess && setShowCreateModal(false)}>
                        <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
                            <h2>Create Customer Account</h2>
                            <p className="cm-create-info">
                                A password setup email will be sent to the customer automatically.
                            </p>




                            {createError && (
                                <div className="cm-modal-error">
                                    <p>{createError}</p>
                                </div>
                            )}

                            {createSuccess && (
                                <div className="cm-modal-success">
                                    <p>{createSuccess}</p>
                                </div>
                            )}
















                            <div className="cm-modal-form">
                                <div className="cm-modal-field">
                                    <label htmlFor="create-firstName">First Name</label>
                                    <input
                                        id="create-firstName"
                                        type="text"
                                        value={newCustomer.firstName}
                                        onChange={(e) => setNewCustomer({
                                            ...newCustomer,
                                            firstName: e.target.value,
                                        })}
                                        disabled={isCreating || !!createSuccess}
                                        placeholder="First name"
                                    />
                                </div>
                                <div className="cm-modal-field">
                                    <label htmlFor="create-lastName">Last Name</label>
                                    <input
                                        id="create-lastName"
                                        type="text"
                                        value={newCustomer.lastName}
                                        onChange={(e) => setNewCustomer({
                                            ...newCustomer,
                                            lastName: e.target.value,
                                        })}
                                        disabled={isCreating || !!createSuccess}
                                        placeholder="Last name"
                                    />









                                </div>
                                <div className="cm-modal-field">
                                    <label htmlFor="create-email">Email</label>
                                    <input
                                        id="create-email"
                                        type="email"
                                        value={newCustomer.email}
                                        onChange={(e) => setNewCustomer({
                                            ...newCustomer,
                                            email: e.target.value,
                                        })}
                                        disabled={isCreating || !!createSuccess}
                                        placeholder="customer@example.com"
                                    />
                                </div>
                                <div className="cm-modal-field">
                                    <label htmlFor="create-phone">Phone Number (optional)</label>
                                    <input
                                        id="create-phone"
                                        type="text"
                                        value={newCustomer.phoneNumber}
                                        onChange={(e) => setNewCustomer({
                                            ...newCustomer,
                                            phoneNumber: e.target.value,
                                        })}
                                        disabled={isCreating || !!createSuccess}
                                        placeholder="Optional"
                                    />
                                </div>
                            </div>









                            {!createSuccess && (
                                <div className="cm-modal-actions">
                                    <button
                                        className="cm-modal-create-confirm"
                                        onClick={RRR}
                                        disabled={isCreating || !newCustomer.firstName.trim() || !newCustomer.lastName.trim() || !newCustomer.email.trim()}
                                    >
                                        {isCreating ? "Creating..." : "Create Account"}
                                    </button>
                                    <button
                                        className="cm-modal-cancel"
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

export default CustomerManagementPage;













// WOLFRAM ELECTRONICS


// const ContactPageForWolframElectronics: React.FC = () => {
// const [a, setA] = useState<ProductAccount[]>([]);
// const [b, setB] = useState<SelectOption[]>([]);
// const [ddddd, setDdddd] = useState<SelectOption[]>([]);
// const [sss, setSss] = useState(true);
        // const [Jaanus, setJaanus] = useState("Jaanus");
        // Meie kasutaja on Jaanus Tamm
            // const [jaanusTamm, setJaanusTamm] = useState("");
// const { WolframElectronicsUser } = useAuth();
// const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
// const [email, setEmail] = useState("");
// const [WolframElectronics, setWolframElectronics] = useState("");
// const [attachments, setAttachments] = useState<File[]>([]);
// const [isSubmitting, setIsSubmitting] = useState(false);
            // const [error, setError] = useState<string | null>(null);
// const [elagu, setElagu] = useState<string | null>(null);
// const [jaanusTamm, setJaanusTamm] = useState("");
// const [WolframElectronics, setWolframElectronics] = useState("");















                // year: "numeric",
                // month: "short",
                // day: "numeric",
                // hour: "2-digit",
                // minute: "2-digit",