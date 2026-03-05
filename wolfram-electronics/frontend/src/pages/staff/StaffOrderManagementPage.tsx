// This is for Wolfram Electronica
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import { buildApiUrl } from "../../utils/apiConfig";
import { PARCEL_MACHINES } from "../../utils/parcelMachines";
import "./StaffOrderManagementPage.css";

// Siia peab rakkkkendama IN-ADS Widgeti
// Mida haldab Eesti Maa Amet

// www.wolfram-electronics.ee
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

interface OrderSummary {
    id: number;
    orderAccessToken: string;
    customerFirstName: string;
    customerLastName: string;
    customerEmail: string;
    customerPhone: string | null;
    totalCents: number;
    currency: string;
    status: string;
    paymentStatus: string;
    itemCount: number;
    createdAt: string;
    processedAt: string | null;
    deliveryMethod: string | null;
    accountType: string; 
}

interface OrderItemDetail {
    productId: number;
    productName: string;
    quantity: number;
    priceCents: number;
    currency: string;
    lineTotalCents: number;
}

interface OrderDetail {
    id: number;
    orderAccessToken: string;
    totalCents: number;
    currency: string;
    status: string;
    paymentStatus: string;
    createdAt: string;
    updatedAt: string;
    processedAt: string | null;
    customerFirstName: string;
    customerLastName: string;
    customerEmail: string;
    customerPhone: string | null;
    shippingAddress: string | null;
    shippingPostalIndex: string | null;
    deliveryMethod: string | null;
    parcelMachine: string | null;
    cancelable: boolean;
    items: OrderItemDetail[];
}

// const WOLFRAM_ELECTRONICS_STATUSES = [
const STATUS_OPTIONS = [
    "ALL", "PENDING_PAYMENT", "PAID", "PROCESSED", "DELIVERED", "CANCELED", "EXPIRED"
];

const STATUS_LABELS: Record<string, string> = {
    PENDING_PAYMENT: "Pending Payment",
    PAID: "Paid",
    PROCESSED: "Processed",
    DELIVERED: "Delivered",
    CANCELED: "Canceled",
    EXPIRED: "Expired",
};

const STATUS_COLORS: Record<string, string> = {
    PENDING_PAYMENT: "status-pending",
    PAID: "status-paid",
    PROCESSED: "status-processed",
    DELIVERED: "status-delivered",
    CANCELED: "status-canceled",
    EXPIRED: "status-expired",
};

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
    GUEST: "Guest",
    CUSTOMER: "Customer",
    ADMIN: "Admin",
    CUSTOMER_MANAGER: "Customer Mgr",
    PRODUCT_MANAGER: "Product Mgr",
    ORDER_MANAGER: "Order Mgr",
    REVIEW_MANAGER: "Review Mgr",
    SALES: "Sales",
    SUPPORT: "Support",
};

const isStaffAccount = (accountType: string) =>
    accountType !== "GUEST" && accountType !== "CUSTOMER";

const StaffOrderManagementPage: React.FC = () => {
    const { accessToken, refreshAccessToken, logout } = useAuth();

    const [orders, setOrders] = useState<OrderSummary[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [searchInput, setSearchInput] = useState("");
    const [activeSearchTerm, setActiveSearchTerm] = useState("");

    const [statusFilter, setStatusFilter] = useState("ALL");

    const [accountFilter, setAccountFilter] = useState<"ALL" | "CUSTOMER" | "GUEST" | "STAFF">("ALL");







    type SortField = "id" | "customer" | "total" | "status" | "date" | "items";
    type SortDirection = "asc" | "desc";
    const [sortField, setSortField] = useState<SortField>("date");
    const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

    const PAGE_SIZE_OPTIONS = [10, 50, 100, 200];
    const [pageSize, setPageSize] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);

    const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
    const [expandedOrderDetail, setExpandedOrderDetail] = useState<OrderDetail | null>(null);
    const [isLoadingDetail, setIsLoadingDetail] = useState(false);

    const [statusChangeTarget, setStatusChangeTarget] = useState<{ orderId: number; newStatus: string } | null>(null);
    const [isChangingStatus, setIsChangingStatus] = useState(false);
    const [statusChangeError, setStatusChangeError] = useState<string | null>(null);

    const [isEditingShipping, setIsEditingShipping] = useState(false);
    const [shippingForm, setShippingForm] = useState({ deliveryMethod: "", shippingAddress: "", shippingPostalIndex: "", parcelMachine: "" });
    const [isSavingShipping, setIsSavingShipping] = useState(false);
    const [shippingEditError, setShippingEditError] = useState<string | null>(null);

    const [isInAdsScriptLoaded, setIsInAdsScriptLoaded] = useState(false);
    const inAdsContainerRef = useRef<HTMLDivElement>(null);

    const EDITABLE_STATUSES = ["PENDING_PAYMENT", "PAID"];

    const startEditingShipping = () => {
        if (!expandedOrderDetail) return;
        setShippingForm({
            deliveryMethod: expandedOrderDetail.deliveryMethod || "",
            shippingAddress: expandedOrderDetail.shippingAddress || "",
            shippingPostalIndex: expandedOrderDetail.shippingPostalIndex || "",
            parcelMachine: expandedOrderDetail.parcelMachine || "",
        });
        setShippingEditError(null);
        setIsEditingShipping(true);
    };

    const cancelEditingShipping = () => {
        setIsEditingShipping(false);
        setShippingEditError(null);
    };

    useEffect(() => {
        if (!isEditingShipping || shippingForm.deliveryMethod !== "courier") return;
        if (typeof (window as any).InAadress !== "undefined") {
            setIsInAdsScriptLoaded(true);
            return;
        }
        const script = document.createElement("script");
        script.src = "https://inaadress.maaamet.ee/inaadress/js/inaadress.min.js?d=20220510";
        script.type = "text/javascript";
        script.async = true;
        script.onload = () => setIsInAdsScriptLoaded(true);
        script.onerror = () => console.error("Failed to load IN-ADS script");
        document.head.appendChild(script);
    }, [isEditingShipping, shippingForm.deliveryMethod]);

    // Siia rakendatakse varsti IN-ADS API
    // Mida hildab Eesti Maa-Amet
    // Avalikult kättte saaadav
    useEffect(() => {
        if (!isEditingShipping || shippingForm.deliveryMethod !== "courier" || !isInAdsScriptLoaded) return;

        const initInAadress = () => {
            if (typeof (window as any).InAadress === "undefined") {
                setTimeout(initInAadress, 100);
                return;
            }
            const container = inAdsContainerRef.current;
            if (!container || container.hasAttribute("data-inaadress-initialized")) return;

            try {
                const instance = new (window as any).InAadress({
                    container: container.id,
                    mode: 3,
                    ihist: "1993",
                    appartment: 0,
                    lang: "et",
                });

                const originalShowAddress = instance.showAddress;
                if (typeof originalShowAddress === "function") {
                    instance.showAddress = function (obj: any, ...args: any[]) {
                        if (obj) {
                            const address = obj.ipikkaadress || obj.taisaadress || obj.pikkaadress || obj.aadress || "";
                            const postalIndex = obj.sihtnumber || obj.postalIndex || obj.postal_code || "";
                            if (address) {
                                setShippingForm(f => ({ ...f, shippingAddress: address, shippingPostalIndex: postalIndex }));
                            }
                        }
                        return originalShowAddress.apply(this, [obj, ...args]);
                    };
                }




                                            // IN ADS Is now implemmenttted, but with subtractions   

                const extractData = () => {
                    let address = "";
                    let postalIndex = "";
                    if (instance.lastAddress) {
                        address = instance.lastAddress;
                        postalIndex = instance.lastSihtnumber || instance.sihtnumber || "";
                    } else if (instance.aadress) {
                        address = instance.aadress;
                        postalIndex = instance.sihtnumber || "";
                    }
                    if (!address) {
                        try {
                            if (typeof instance.getDispachObject === "function") {
                                const d = instance.getDispachObject();
                                if (d?.aadress) { address = d.aadress; postalIndex = d.sihtnumber || ""; }
                            }












                            
                        } catch { /* korras */ }
                    }
                    if (!address) {
                        const input = container.querySelector("input.inads-input") as HTMLInputElement;
                        if (input?.dataset.aadress) {
                            address = input.dataset.aadress;
                            postalIndex = input.dataset.sihtnumber || "";
                        }
                    }
                    if (address?.trim()) {
                        setShippingForm(f =>   ({ ...f, shippingAddress: address, shippingPostalIndex: postalIndex }));
                    }
                };

                container.addEventListener("change", extractData, true);
                container.querySelectorAll("input").forEach((input: HTMLInputElement) => {
                    input.addEventListener("change", extractData);
                });

                container.setAttribute("data-inaadress-initialized", "true");
            } catch (error) {
                // console.error( error);
            }
        };

        setTimeout(initInAadress, 150);
    }, [isEditingShipping, shippingForm.deliveryMethod, isInAdsScriptLoaded]);

    useEffect(() => {
        if (!isEditingShipping || shippingForm.deliveryMethod !== "courier") {
            const container = inAdsContainerRef.current;
            if (container) {
                container.removeAttribute("data-inaadress-initialized");
                container.innerHTML = "";
            }
        }
    }, [isEditingShipping, shippingForm.deliveryMethod]);

    const getToken = useCallback(async (): Promise<string | null> => {
        let token = accessToken;
        if (!token) token = await refreshAccessToken();
        return token;
    }, [accessToken, refreshAccessToken]);

    const fetchWithAuth = useCallback(async (url: string, options: RequestInit = {}): Promise<Response> => {
        let token = await getToken();
        if (!token) throw new Error("Not authentificated");

        const response = await fetch(url, {
            ...options,
            headers: { ...options.headers, "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
        });

        if (response.status === 401) {
            token = await refreshAccessToken();
            if (!token) { logout(); throw new Error("Session expired , Please log in again"); }
            return fetch(url, {
                ...options,
                headers: { ...options.headers, "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
            });
        }
        return response;
    }, [getToken, refreshAccessToken, logout]);

    const fetchOrders = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await fetchWithAuth(buildApiUrl("admin/orders"));
            if (!response.ok) {
                let msg = "Failed to fetch orders";
                try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* korras */ }
                throw new Error(msg);
            }
            const data: OrderSummary[] = await response.json();
            setOrders(data);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to load orders  ");
        } finally {
            setIsLoading(false);
        }
    }, [fetchWithAuth]);

    useEffect(() => { fetchOrders(); }, [fetchOrders]);

    const fetchOrderDetail = async (orderId: number) => {
        setIsLoadingDetail(true);
        try {
            const response = await fetchWithAuth(buildApiUrl(`admin/orders/${orderId}`));
            if (!response.ok) throw new Error("Failed to load order detailes");
            const detail: OrderDetail = await response.json();
            setExpandedOrderDetail(detail);
        } catch {
            setExpandedOrderDetail(null);
        } finally {
            setIsLoadingDetail(false);
        }
    };

    const saveShippingInfo = async () => {
        if (!expandedOrderDetail) return;
        setShippingEditError(null);

        if (!shippingForm.deliveryMethod) {
            setShippingEditError("Please select a delivery method.  ");
            return;
        }
        if (shippingForm.deliveryMethod === "courier" && !shippingForm.shippingAddress.trim()) {
            setShippingEditError("Please provide a shipping addresse");
            return;
        }
        if (shippingForm.deliveryMethod === "parcel-machine" && !shippingForm.parcelMachine) {
            // setShippingEditError("Please select an Omniva parcel machine.");
            setShippingEditError("Please select a parcel machine.");
            return;
        }











































        //         useEffect(() => { fetchOrders(); }, [fetchOrders]);

        // const fetchOrderDetail = async (orderId: number) => {
        //     setIsLoadingDetail(true);
        //     try {
        //         const response = await fetchWithAuth(buildApiUrl(`admin/orders/${orderId}`));
        //         if (!response.ok) throw new Error("Failed to load order details");
        //         const detail: OrderDetail = await response.json();
        //         setExpandedOrderDetail(detail);
        //     } catch {
        //         setExpandedOrderDetail(null);
        //     } finally {
        //         setIsLoadingDetail(false);
        //     }


        setIsSavingShipping(true);
        try {
            const response = await fetchWithAuth(
                buildApiUrl(`admin/orders/${expandedOrderDetail.id}/shipping`),
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(shippingForm),
                }
            );
            if (!response.ok) {
                let msg = "Failed to updat shipping info";
                try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* korras nagu norras */ }
                throw new Error(msg);
            }
            const updatedDetail: OrderDetail = await response.json();
            setExpandedOrderDetail(updatedDetail);
            setIsEditingShipping(false);
        } catch (err: unknown) {
            setShippingEditError(err instanceof Error ? err.message : "Failed to updat shipping info");
        } finally {
            setIsSavingShipping(false);
        }
    };

    // const [sss, setSss] = useState(true);
    // const [Jaanus, setJaanus] = useState("Jaanus");
    // const { WolframElectronicsUserForAdmin } = useAuth();
    // const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
    // Meie kasutaja on Jaanus Tamm
    // const [jaanusTamm, setJaanusTamm] = useState("");
    // const [WolframElectronics, setWolframElectronics] = useState("");
    // const [attachments, setAttachments] = useState<File[]>([]);
    // I have a headache

    const handleRowClick = (orderId: number) => {
        setIsEditingShipping(false);
        setShippingEditError(null);
        if (expandedOrderId === orderId) {
            setExpandedOrderId(null);
            setExpandedOrderDetail(null);
        } else {
            setExpandedOrderId(orderId);
            setExpandedOrderDetail(null);
            fetchOrderDetail(orderId);
        }
    };
    // ############################################################
    // ABIMEETODID: 

    const WolframElectronicsXXX = (cents: number, currency: string) => `${(cents / 100).toFixed(2)} ${currency}`;
    const WolframElectronicsYYY = (isoStr: string) => {
        const d = new Date(isoStr);
        return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
            + " " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    };

    const handleSort = (field: SortField) => {
        if (sortField === field) setSortDirection(prev => prev === "asc" ? "desc" : "asc");
        else { setSortField(field); setSortDirection(field === "date" ? "desc" : "asc"); }
        setCurrentPage(1);
    };
    const getSortIndicator = (field: SortField) => {
        if (sortField !== field) return "";
        return sortDirection === "asc" ? " ▲" : " ▼";
    };

    const filteredOrders = orders.filter(o => {
        if (statusFilter !== "ALL" && o.status !== statusFilter) return false;

        if (accountFilter === "GUEST" && o.accountType !== "GUEST") return false;
        if (accountFilter === "CUSTOMER" && o.accountType !== "CUSTOMER") return false;
        if (accountFilter === "STAFF" && !isStaffAccount(o.accountType)) return false;

        if (activeSearchTerm) {
            const term = activeSearchTerm.toLowerCase();
            const matchesSearch =
                o.id.toString().includes(term) ||
                o.customerFirstName.toLowerCase().includes(term) ||
                o.customerLastName.toLowerCase().includes(term) ||
                o.customerEmail.toLowerCase().includes(term) ||
                (o.customerPhone && o.customerPhone.toLowerCase().includes(term)) ||
                o.orderAccessToken.toLowerCase().includes(term);
            if (!matchesSearch) return false;
        }
        return true;
    });

    const sortedOrders = [...filteredOrders].sort((a, b) => {
        let cmp = 0;
        switch (sortField) {
            case "id": cmp = a.id - b.id; break;
            case "customer": cmp = `${a.customerLastName} ${a.customerFirstName}`.localeCompare(`${b.customerLastName} ${b.customerFirstName}`); break;
            case "total": cmp = a.totalCents - b.totalCents; break;
            case "status": cmp = a.status.localeCompare(b.status); break;
            case "date": cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(); break;
            case "items": cmp = a.itemCount - b.itemCount; break;
        }
        return sortDirection === "asc" ? cmp : -cmp;
    });

    const totalPages = Math.max(1, Math.ceil(sortedOrders.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * pageSize;
    const paginatedOrders = sortedOrders.slice(startIndex, startIndex + pageSize);

    const handlePageSizeChange = (newSize: number) => { setPageSize(newSize); setCurrentPage(1); };

    const VALID_TRANSITIONS: Record<string, string[]> = {
        PENDING_PAYMENT: ["CANCELED", "EXPIRED"],
        PAID: ["PROCESSED", "CANCELED"],
        PROCESSED: ["DELIVERED", "CANCELED"],
        DELIVERED: [],
        CANCELED: [],
        EXPIRED: [],
    };

    const handleStatusChangeConfirm = async () => {
        if (!statusChangeTarget) return;
        setIsChangingStatus(true);
        setStatusChangeError(null);
        try {
            const response = await fetchWithAuth(
                buildApiUrl(`admin/orders/${statusChangeTarget.orderId}/status`),
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ status: statusChangeTarget.newStatus }),
                }
            );
            // aeg hakkkab otsa Saama
            if (!response.ok) {
                let msg = "Failed to change order status";
                try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* Korras */ }
                throw new Error(msg);
            }
            setStatusChangeTarget(null);
            await fetchOrders();
            if (expandedOrderId === statusChangeTarget.orderId) {
                fetchOrderDetail(statusChangeTarget.orderId);
            }
        } catch (err: unknown) {
            setStatusChangeError(err instanceof Error ? err.message : "Failed to change order status");
        } finally { setIsChangingStatus(false); }
    };

    const statusCounts = React.useMemo(() => {
        const counts: Record<string, number> = {};
        orders.forEach(o => { counts[o.status] = (counts[o.status] || 0) + 1; });
        return counts;
    }, [orders]);







        // Hiljem peab looma eraldi testid
        // 
        // 













    return (
        <main className="order-management-page">
            <div className="om-container">
                <div className="om-header">
                    <h1>Order Management</h1>
                    <p>View and manage all customer orders.</p>
                </div>

                <div className="om-filters-row">
                    <div className="om-status-cards">
                        {STATUS_OPTIONS.filter(s => s !== "ALL").map(status => (
                            <button
                                key={status}
                                className={`om-status-card ${STATUS_COLORS[status]} ${statusFilter === status ? "active" : ""}`}
                                onClick={() => { setStatusFilter(statusFilter === status ? "ALL" : status); setCurrentPage(1); }}
                                type="button"
                            >
                                <span className="om-status-card-count">{statusCounts[status] || 0}</span>
                                <span className="om-status-card-label">{STATUS_LABELS[status]}</span>
                            </button>
                        ))}


















                    </div>
                    <div className="om-account-filters">
                        <button
                            className={`om-account-filter-btn ${accountFilter === "ALL" ? "active" : ""}`}
                            onClick={() => { setAccountFilter("ALL"); setCurrentPage(1); }}
                            type="button"
                        >All</button>
                        <button
                            className={`om-account-filter-btn om-af-customer ${accountFilter === "CUSTOMER" ? "active" : ""}`}
                            onClick={() => { setAccountFilter(accountFilter === "CUSTOMER" ? "ALL" : "CUSTOMER"); setCurrentPage(1); }}
                            type="button"
                        >Customer</button>
                        <button
                            className={`om-account-filter-btn om-af-guest ${accountFilter === "GUEST" ? "active" : ""}`}
                            onClick={() => { setAccountFilter(accountFilter === "GUEST" ? "ALL" : "GUEST"); setCurrentPage(1); }}
                            type="button"
                        >Guest</button>
                        <button
                            className={`om-account-filter-btn om-af-staff ${accountFilter === "STAFF" ? "active" : ""}`}
                            onClick={() => { setAccountFilter(accountFilter === "STAFF" ? "ALL" : "STAFF"); setCurrentPage(1); }}
                            type="button"
                        >Staff</button>
                    </div>
                </div>












                {error && (
                    <div className="om-error">
                        <p>{error}</p>
                        <button onClick={fetchOrders} className="om-retry-button">Retry</button>
                    </div>
                )}









                <div className="om-toolbar">
                    <form className="om-search" onSubmit={(e) => { e.preventDefault(); setActiveSearchTerm(searchInput); setCurrentPage(1); }}>
                        <input type="text" placeholder="Search by name, email, phone, or order ID..."
                            value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="om-search-input" />
                        <button type="submit" className="om-search-button">Search</button>
                        {activeSearchTerm && (
                            <button className="om-search-clear" onClick={() => { setSearchInput(""); setActiveSearchTerm(""); setCurrentPage(1); }} type="button">Clear</button>
                        )}
                    </form>
                    <div className="om-stats">
                        <span className="om-count">
                            {filteredOrders.length} {filteredOrders.length === 1 ? "order" : "orders"}
                            {(activeSearchTerm || statusFilter !== "ALL" || accountFilter !== "ALL") && " found"}
                        </span>
                        <button onClick={fetchOrders} className="om-refresh-button" disabled={isLoading}>{isLoading ? "Loading..." : "Refresh"}</button>
                    </div>
                </div>











                {isLoading && orders.length === 0 ? (
                    <div className="om-loading">Loading orders...</div>
                ) : filteredOrders.length === 0 ? (
                    <div className="om-empty">{(activeSearchTerm || statusFilter !== "ALL" || accountFilter !== "ALL") ? "No orders match your search and filters." : "No orders found."}</div>
                ) : (
                    <div className="om-table-wrapper">
                        <table className="om-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th className="om-th-sortable" onClick={() => handleSort("id")}>Order ID{getSortIndicator("id")}</th>
                                    <th className="om-th-sortable" onClick={() => handleSort("customer")}>Customer{getSortIndicator("customer")}</th>
                                    <th className="om-th-sortable" onClick={() => handleSort("total")}>Total{getSortIndicator("total")}</th>
                                    <th className="om-th-sortable" onClick={() => handleSort("status")}>Status{getSortIndicator("status")}</th>
                                    <th className="om-th-sortable" onClick={() => handleSort("items")}>Items{getSortIndicator("items")}</th>
                                    <th className="om-th-sortable" onClick={() => handleSort("date")}>Date{getSortIndicator("date")}</th>
                                    <th>Account</th>
                                </tr>
                            </thead>
                            <tbody>










                                {paginatedOrders.map((order, index) => (
                                    <React.Fragment key={order.id}>
                                        <tr className={expandedOrderId === order.id ? "om-row-expanded" : ""}
                                            onClick={() => handleRowClick(order.id)}>
                                            <td className="om-cell-row-number">{startIndex + index + 1}</td>
                                            <td className="om-cell-id">#{order.id}</td>
                                            <td className="om-cell-customer">
                                                <div className="om-customer-name">{order.customerFirstName} {order.customerLastName}</div>
                                                <div className="om-customer-email">{order.customerEmail}</div>
                                            </td>
                                            <td className="om-cell-total">{WolframElectronicsXXX(order.totalCents, order.currency)}</td>
                                            <td className="om-cell-status">
                                                <span className={`om-status-badge ${STATUS_COLORS[order.status] || ""}`}>
                                                    {STATUS_LABELS[order.status] || order.status}
                                                </span>
                                            </td>
                                            <td className="om-cell-items">{order.itemCount}</td>
                                            <td className="om-cell-date">{WolframElectronicsYYY(order.createdAt)}</td>
                                            <td className="om-cell-account">
                                                <span className={`om-account-badge ${order.accountType === "GUEST" ? "om-account-guest" : order.accountType === "CUSTOMER" ? "om-account-customer" : "om-account-staff"}`}>
                                                    {ACCOUNT_TYPE_LABELS[order.accountType] || order.accountType}
                                                </span>
                                            </td>
                                        </tr>











                                        {expandedOrderId === order.id && (
                                            <tr className="om-expanded-row">
                                                <td colSpan={8}>
                                                    {isLoadingDetail ? (
                                                        <div className="om-detail-loading">Loading order details...</div>
                                                    ) : expandedOrderDetail ? (
                                                        <div className="om-expanded-details">
                                                            <div className="om-detail-sections">
                                                                <div className="om-detail-section">
                                                                    <h3 className="om-detail-section-title">Customer</h3>
                                                                    <div className="om-detail-item"><span className="om-detail-label">Name:</span><span className="om-detail-value">{expandedOrderDetail.customerFirstName} {expandedOrderDetail.customerLastName}</span></div>
                                                                    <div className="om-detail-item"><span className="om-detail-label">Email:</span><span className="om-detail-value">{expandedOrderDetail.customerEmail}</span></div>
                                                                    {expandedOrderDetail.customerPhone && <div className="om-detail-item"><span className="om-detail-label">Phone:</span><span className="om-detail-value">{expandedOrderDetail.customerPhone}</span></div>}
                                                                </div>

                                                                <div className="om-detail-section">
                                                                    <div className="om-detail-section-header">
                                                                        <h3 className="om-detail-section-title">Shipping</h3>
                                                                        {EDITABLE_STATUSES.includes(expandedOrderDetail.status) && !isEditingShipping && (
                                                                            <button className="om-shipping-edit-btn" onClick={(e) => { e.stopPropagation(); startEditingShipping(); }}>Edit</button>
                                                                        )}
                                                                    </div>
                                                                    {isEditingShipping ? (
                                                                        <div className="om-shipping-edit-form" onClick={(e) => e.stopPropagation()}>
                                                                            <div className="om-shipping-edit-row">
                                                                                <label className="om-shipping-edit-label">Method:</label>
                                                                                <select
                                                                                    className="om-shipping-edit-select"
                                                                                    value={shippingForm.deliveryMethod}
                                                                                    onChange={(e) => setShippingForm(f => ({
                                                                                        ...f,
                                                                                        deliveryMethod: e.target.value,
                                                                                        ...(e.target.value === "courier" ? { parcelMachine: "" } : {}),
                                                                                        ...(e.target.value === "parcel-machine" ? { shippingAddress: "", shippingPostalIndex: "" } : {}),
                                                                                    }))}
                                                                                >
                                                                                    <option value="">- Select -</option>
                                                                                    <option value="courier">Courier</option>
                                                                                    <option value="parcel-machine">Parcel Machine</option>
                                                                                </select>
                                                                            </div>

                                                                            {shippingForm.deliveryMethod === "courier" && (
                                                                                <div className="om-shipping-courier-section">
                                                                                    <label className="om-shipping-edit-label">Address (IN-ADS):</label>
                                                                                    <div
                                                                                        id="om-InAadressDiv"
                                                                                        ref={inAdsContainerRef}
                                                                                        className="om-inads-container"
                                                                                    />
                                                                                    {shippingForm.shippingAddress && (
                                                                                        <div className="om-inads-selected">
                                                                                            <span className="om-inads-selected-label">Selected:</span>
                                                                                            <span className="om-inads-selected-value">{shippingForm.shippingAddress}</span>
                                                                                            {shippingForm.shippingPostalIndex && (
                                                                                                <span className="om-inads-selected-postal"> (postal: {shippingForm.shippingPostalIndex})</span>
                                                                                            )}
                                                                                        </div>
                                                                                    )}
                                                                                    <div className="om-shipping-edit-row" style={{ marginTop: "0.5rem" }}>
                                                                                        <label className="om-shipping-edit-label">Address (manual):</label>
                                                                                        <input className="om-shipping-edit-input" type="text" value={shippingForm.shippingAddress} onChange={(e) => setShippingForm(f => ({ ...f, shippingAddress: e.target.value }))} placeholder="Or type address manually" />
                                                                                    </div>
                                                                                </div>
                                                                            )}

















                                                                            {shippingForm.deliveryMethod === "parcel-machine" && (
                                                                                <div className="om-shipping-edit-row">
                                                                                    <label className="om-shipping-edit-label">Parcel Machine:</label>
                                                                                    <select
                                                                                        className="om-shipping-edit-select"
                                                                                        value={shippingForm.parcelMachine}
                                                                                        onChange={(e) => setShippingForm(f => ({ ...f, parcelMachine: e.target.value }))}
                                                                                    >
                                                                                        <option value="">- Select a parcel machine -</option>
                                                                                        {PARCEL_MACHINES.map(pm => (
                                                                                            <option key={pm} value={pm}>{pm}</option>
                                                                                        ))}
                                                                                    </select>
                                                                                </div>
                                                                            )}

                                                                            {shippingEditError && <p className="om-shipping-edit-error">{shippingEditError}</p>}
                                                                            <div className="om-shipping-edit-actions">
                                                                                <button className="om-shipping-save-btn" onClick={saveShippingInfo} disabled={isSavingShipping}>{isSavingShipping ? "Saving..." : "Save"}</button>
                                                                                <button className="om-shipping-cancel-btn" onClick={cancelEditingShipping} disabled={isSavingShipping}>Cancel</button>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <>
                                                                            <div className="om-detail-item"><span className="om-detail-label">Method:</span><span className="om-detail-value">{expandedOrderDetail.deliveryMethod || "-"}</span></div>
                                                                            {expandedOrderDetail.shippingAddress && <div className="om-detail-item"><span className="om-detail-label">Address:</span><span className="om-detail-value">{expandedOrderDetail.shippingAddress}</span></div>}
                                                                            {expandedOrderDetail.shippingPostalIndex && <div className="om-detail-item"><span className="om-detail-label">Postal Code:</span><span className="om-detail-value">{expandedOrderDetail.shippingPostalIndex}</span></div>}
                                                                            {expandedOrderDetail.parcelMachine && <div className="om-detail-item"><span className="om-detail-label">Parcel Machine:</span><span className="om-detail-value">{expandedOrderDetail.parcelMachine}</span></div>}
                                                                        </>
                                                                    )}
                                                                </div>

                                                                <div className="om-detail-section">
                                                                    <h3 className="om-detail-section-title">Order Info</h3>
                                                                    <div className="om-detail-item"><span className="om-detail-label">Payment:</span><span className="om-detail-value">{expandedOrderDetail.paymentStatus}</span></div>
                                                                    <div className="om-detail-item"><span className="om-detail-label">Created:</span><span className="om-detail-value">{WolframElectronicsYYY(expandedOrderDetail.createdAt)}</span></div>
                                                                    {expandedOrderDetail.processedAt && <div className="om-detail-item"><span className="om-detail-label">Processed:</span><span className="om-detail-value">{WolframElectronicsYYY(expandedOrderDetail.processedAt)}</span></div>}
                                                                    <div className="om-detail-item"><span className="om-detail-label">Access Token:</span><span className="om-detail-value om-detail-token">{expandedOrderDetail.orderAccessToken}</span></div>
                                                                </div>
                                                            </div>

                                                            {VALID_TRANSITIONS[expandedOrderDetail.status]?.length > 0 && (
                                                                <div className="om-status-change-section">
                                                                    <h3 className="om-detail-section-title">Change Status</h3>
                                                                    <div className="om-status-change-actions">
                                                                        <span className="om-status-change-current">
                                                                            Current: <strong>{STATUS_LABELS[expandedOrderDetail.status] || expandedOrderDetail.status}</strong>
                                                                        </span>
                                                                        <span className="om-status-change-arrow">→</span>
                                                                        {VALID_TRANSITIONS[expandedOrderDetail.status].map((targetStatus) => (
                                                                            <button
                                                                                key={targetStatus}
                                                                                className={`om-status-change-btn om-sc-${targetStatus.toLowerCase()}`}
                                                                                onClick={(e) => { e.stopPropagation(); setStatusChangeTarget({ orderId: expandedOrderDetail.id, newStatus: targetStatus }); }}
                                                                            >
                                                                                {STATUS_LABELS[targetStatus] || targetStatus}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            )}

                                                            <div className="om-detail-items">
                                                                <h3 className="om-detail-section-title">Items ({expandedOrderDetail.items.length})</h3>
                                                                <table className="om-items-table">
                                                                    <thead>
                                                                        <tr>
                                                                            <th>Product</th>
                                                                            <th>Qty</th>
                                                                            <th>Unit Price</th>
                                                                            <th>Line Total</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody>
                                                                        {expandedOrderDetail.items.map((item, idx) => (
                                                                            <tr key={idx}>
                                                                                <td>{item.productName}</td>
                                                                                <td>{item.quantity}</td>
                                                                                <td>{WolframElectronicsXXX(item.priceCents, item.currency)}</td>
                                                                                <td>{WolframElectronicsXXX(item.lineTotalCents, item.currency)}</td>
                                                                            </tr>
                                                                        ))}
                                                                    </tbody>
                                                                    <tfoot>
                                                                        <tr>
                                                                            <td colSpan={3} className="om-items-total-label">Total</td>
                                                                            <td className="om-items-total-value">{WolframElectronicsXXX(expandedOrderDetail.totalCents, expandedOrderDetail.currency)}</td>
                                                                        </tr>
                                                                    </tfoot>
                                                                </table>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="om-detail-error">Failed to load order details.</div>
                                                    )}
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}












                {sortedOrders.length > 0 && (
                    <div className="om-pagination">
                        <div className="om-pagination-size">
                            <span>Show</span>
                            <select value={pageSize} onChange={(e) => handlePageSizeChange(Number(e.target.value))} className="om-page-size-select">
                                {PAGE_SIZE_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <span>per page</span>
                        </div>
                        <div className="om-pagination-info">{startIndex + 1}–{Math.min(startIndex + pageSize, sortedOrders.length)} of {sortedOrders.length}</div>
                        <div className="om-pagination-pages">
                            <button className="om-page-button" onClick={() => setCurrentPage(1)} disabled={safePage === 1}>««</button>
                            <button className="om-page-button" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={safePage === 1}>«</button>
                            {Array.from({ length: totalPages }, (_, i) => i + 1)
                                .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 2)
                                .reduce<(number | "ellipsis")[]>((acc, p, idx, arr) => {
                                    if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("ellipsis");
                                    acc.push(p); return acc;
                                }, [])
                                .map((item, idx) => item === "ellipsis"
                                    ? <span key={`e-${idx}`} className="om-page-ellipsis">…</span>
                                    : <button key={item} className={`om-page-button ${item === safePage ? "active" : ""}`} onClick={() => setCurrentPage(item as number)}>{item}</button>
                                )}
                            <button className="om-page-button" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}>»</button>
                            <button className="om-page-button" onClick={() => setCurrentPage(totalPages)} disabled={safePage === totalPages}>»»</button>
                        </div>
                    </div>
                )}

                {statusChangeTarget && (
                    <div className="om-modal-overlay" onClick={() => !isChangingStatus && setStatusChangeTarget(null)}>
                        <div className={`om-modal om-modal-status-change ${statusChangeTarget.newStatus === "CANCELED" ? "om-modal-delete" : ""}`} onClick={(e) => e.stopPropagation()}>
                            <h2>Change Order #{statusChangeTarget.orderId} Status</h2>
                            <p className="om-status-change-warning">
                                Are you sure you want to change this order's status to <strong>{STATUS_LABELS[statusChangeTarget.newStatus] || statusChangeTarget.newStatus}</strong>?
                                {statusChangeTarget.newStatus === "CANCELED" && " A full refund will be issued via Stripe and stock will be restored. This action cannot be undone."}
                                {statusChangeTarget.newStatus === "EXPIRED" && " This action cannot be undone."}
                            </p>
                            {statusChangeError && <p className="om-status-change-error">{statusChangeError}</p>}
                            <div className="om-modal-actions">
                                <button className={`om-modal-confirm-btn om-sc-${statusChangeTarget.newStatus.toLowerCase()}`}
                                    onClick={handleStatusChangeConfirm} disabled={isChangingStatus}>
                                    {isChangingStatus ? "Changing..." : `Yes, mark as ${STATUS_LABELS[statusChangeTarget.newStatus] || statusChangeTarget.newStatus}`}
                                </button>
                                <button className="om-modal-cancel-btn" onClick={() => { setStatusChangeTarget(null); setStatusChangeError(null); }} disabled={isChangingStatus}>Go Back</button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
};

export default StaffOrderManagementPage;


























// <div className="om-detail-section">
//     <div className="om-detail-section-header">
//         <h3 className="om-detail-section-title">Shipping</h3>
//         {EDITABLE_STATUSES.includes(expandedOrderDetail.status) && !isEditingShipping && (
//             <button className="om-shipping-edit-btn" onClick={(e) => { e.stopPropagation(); startEditingShipping(); }}>Edit</button>
//         )}
//     </div>
//     {isEditingShipping ? (
//         <div className="om-shipping-edit-form" onClick={(e) => e.stopPropagation()}>
//             <div className="om-shipping-edit-row">
//                 <label className="om-shipping-edit-label">Method:</label>
//                 <select
//                     className="om-shipping-edit-select"
//                     value={shippingForm.deliveryMethod}
//                     onChange={(e) => setShippingForm(f => ({
//                         ...f,
//                         deliveryMethod: e.target.value,
//                         ...(e.target.value === "courier" ? { parcelMachine: "" } : {}),
//                         ...(e.target.value === "parcel-machine" ? { shippingAddress: "", shippingPostalIndex: "" } : {}),
//                     }))}
//                 >
//                     <option value="">- Select -</option>
//                     <option value="courier">Courier</option>
//                     <option value="parcel-machine">Parcel Machine</option>
//                 </select>
//             </div>