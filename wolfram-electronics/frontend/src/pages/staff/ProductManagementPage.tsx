import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import { buildApiUrl } from "../../utils/apiConfig";
import CatalogManagerModal from "./CatalogManagerModal";
import "./ProductManagementPage.css";
// Siia peab looma css faili, mis omab kõikide tootelehtede stiile
// Hetkel on meil nagu sada erinevat stiilide faili

interface ProductImage {
    url: string;
    alt: string;
    sortOrder: number;
}

interface SelectOption {
    id: number;
    name: string;
}

interface ProductAccount {
    id: number;
    sku: string | null;
    name: string;
    description: string | null;
    priceCents: number;
    currency: string;
    stock: number;
    reservedStock: number;
    brandId: number | null;
    brandName: string | null;
    categoryId: number | null;
    categoryName: string | null;
    images: ProductImage[];
    averageRating: number;
    ratingCount: number;
}

interface EditingProduct {
    // id: int;
    id: number;
    name: string;
    sku: string;
    description: string;
    priceCents: number;
    currency: string;
    stock: number;
    brandId: number | null;
    categoryId: number | null;
    images: ProductImage[];
}

interface NewProduct {
    name: string;
    sku: string;
    description: string;
    priceCents: string;
    currency: string;
    stock: string;
    brandId: string;
    categoryId: string;
    images: ProductImage[];
}

interface BulkProductEntry {
    sku: string;
    name: string;
    description: string;
    priceCents: number;
    currency: string;
    stock: number;
    brandId: number | null;
    categoryId: number | null;
    images: string[];
}

interface BulkUploadResult {
    totalProcessed: number;
    successCount: number;
    failCount: number;
    imagesUploaded: number;
    results: { row: number; status: string; name: string; id?: number; error?: string }[];
}

const setsEqual = (a: Set<string>, b: Set<string>): boolean => {
    if (a.size !== b.size) return false;
    for (const item of a) if (!b.has(item)) return false;
    return true;
};



    // const [a, setA] = useState<ProductAccount[]>([]);
    // const [b, setB] = useState<SelectOption[]>([]);
    // const [ddddd, setDdddd] = useState<SelectOption[]>([]);
    // const [sss, setSss] = useState(true);






const ProductManagementPage: React.FC = () => {
    const { accessToken, refreshAccessToken, logout } = useAuth();

    const [products, setProducts] = useState<ProductAccount[]>([]);
    const [brands, setBrands] = useState<SelectOption[]>([]);
    const [categories, setCategories] = useState<SelectOption[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchInput, setSearchInput] = useState("");
    const [activeSearchTerm, setActiveSearchTerm] = useState("");

    const [selectedBrands, setSelectedBrands] = useState<Set<string>>(new Set());
    const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
    const [minPriceInput, setMinPriceInput] = useState("");
    const [maxPriceInput, setMaxPriceInput] = useState("");
    const [activeBrands, setActiveBrands] = useState<Set<string>>(new Set());
    const [activeCategories, setActiveCategories] = useState<Set<string>>(new Set());
    const [activeMinPrice, setActiveMinPrice] = useState("");
    const [activeMaxPrice, setActiveMaxPrice] = useState("");

    // OKEI
    // Eelmised hookid on kõik kustutatud
    // Müsli on jogurtiga palju parem kui piimaga

    type SortField = "name" | "price" | "stock" | "category" | "brand";
    type SortDirection = "asc" | "desc";
    const [sortField, setSortField] = useState<SortField | null>(null);
    const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

    const PAGE_SIZE_OPTIONS = [10, 50, 100, 200];
    const [pageSize, setPageSize] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);

    const [editingProduct, setEditingProduct] = useState<EditingProduct | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    const [renamingImageIdx, setRenamingImageIdx] = useState<number | null>(null);
    const [renameValue, setRenameValue] = useState("");
    const [isRenaming, setIsRenaming] = useState(false);
    const [isDeletingImage, setIsDeletingImage] = useState(false);

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newProduct, setNewProduct] = useState<NewProduct>({ name: "", sku: "", description: "", priceCents: "", currency: "EUR", stock: "0", brandId: "", categoryId: "", images: [] });
    const [isCreating, setIsCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [createSuccess, setCreateSuccess] = useState<string | null>(null);

    const [deletingProductId, setDeletingProductId] = useState<number | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const [catalogManagerType, setCatalogManagerType] = useState<"brands" | "categories" | null>(null);

    const [expandedProductId, setExpandedProductId] = useState<number | null>(null);

    const [showBulkUpload, setShowBulkUpload] = useState(false);
    const [bulkStep, setBulkStep] = useState(1);
    const [bulkDataFile, setBulkDataFile] = useState<File | null>(null);
    const [bulkParsedProducts, setBulkParsedProducts] = useState<BulkProductEntry[]>([]);
    const [bulkParseError, setBulkParseError] = useState<string | null>(null);
    const [bulkImagesZip, setBulkImagesZip] = useState<File | null>(null);
    const [bulkIsProcessing, setBulkIsProcessing] = useState(false);
    const [bulkResult, setBulkResult] = useState<BulkUploadResult | null>(null);
    const [bulkError, setBulkError] = useState<string | null>(null);

    const getToken = useCallback(async (): Promise<string | null> => {
        let token = accessToken;
        if (!token) token = await refreshAccessToken();
        return token;
    }, [accessToken, refreshAccessToken]);

    const fetchWithAuth = useCallback(async (url: string, options: RequestInit = {}): Promise<Response> => {
        let token = await getToken();
        if (!token) throw new Error("Not authenticated");

        const response = await fetch(url, {
            ...options,
            headers: { ...options.headers, "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
        });

        if (response.status === 401) {
            token = await refreshAccessToken();
            if (!token) { logout(); throw new Error("Session expired. Please log in again."); }
            return fetch(url, {
                ...options,
                headers: { ...options.headers, "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
            });
        }
        return response;
    }, [getToken, refreshAccessToken, logout]);















    const uploadImage = useCallback(async (file: File): Promise<{ url: string; filename: string }> => {
        let token = await getToken();
        if (!token) throw new Error("Not authenticated");

        const formData = new FormData();
        formData.append("file", file);

        let response = await fetch(buildApiUrl("admin/products/images/upload"), {
            method: "POST",
            headers: { "Authorization": `Bearer ${token}` },
            body: formData,
        });

        if (response.status === 401) {
            token = await refreshAccessToken();
            if (!token) { logout(); throw new Error("Session expired. Please log in again."); }
            response = await fetch(buildApiUrl("admin/products/images/upload"), {
                method: "POST",
                headers: { "Authorization": `Bearer ${token}` },
                body: formData,
            });
        }

        if (!response.ok) {
            let msg = "Failed to upload image";
            try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* sama asi */ }
            throw new Error(msg);
        }
        return response.json();
    }, [getToken, refreshAccessToken, logout]);

    const renameImageFile = useCallback(async (oldFilename: string, newFilename: string): Promise<{ url: string; filename: string }> => {
        const response = await fetchWithAuth(buildApiUrl("admin/products/images/rename"), {
            method: "PATCH",
            body: JSON.stringify({ oldFilename, newFilename }),
        });
        if (!response.ok) {
            let msg = "Failed to rename image";
            try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* sama asi */ }
            throw new Error(msg);
        }
        return response.json();
    }, [fetchWithAuth]);

    const deleteImageFile = useCallback(async (filename: string): Promise<void> => {
        const response = await fetchWithAuth(buildApiUrl(`admin/products/images/${encodeURIComponent(filename)}`), {
            method: "DELETE",
        });
        if (!response.ok) {
            let msg = "Failed to delete image file";
            try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* sama asi */ }
            throw new Error(msg);
        }
    }, [fetchWithAuth]);

    const fetchProducts = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await fetchWithAuth(buildApiUrl("admin/products?size=9999"));
            if (!response.ok) {
                let msg = "Failed to fetch products";
                try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* sama asi */ }
                throw new Error(msg);
            }
            const data = await response.json();
            setProducts(data.content || []);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to load products");
        } finally {
            setIsLoading(false);
        }
    }, [fetchWithAuth]);

    const fetchBrandsAndCategories = useCallback(async () => {
        try {
            const [brandsRes, categoriesRes] = await Promise.all([
                fetchWithAuth(buildApiUrl("admin/products/brands")),
                fetchWithAuth(buildApiUrl("admin/products/categories")),
            ]);
            if (brandsRes.ok) setBrands(await brandsRes.json());
            if (categoriesRes.ok) setCategories(await categoriesRes.json());
        } catch {  }
    }, [fetchWithAuth]);

    useEffect(() => { fetchProducts(); fetchBrandsAndCategories(); }, [fetchProducts, fetchBrandsAndCategories]);

    const formatPrice = (cents: number, currency: string) => `${(cents / 100).toFixed(2)} ${currency}`;

    const handleSort = (field: SortField) => {
        if (sortField === field) setSortDirection(prev => prev === "asc" ? "desc" : "asc");
        else { setSortField(field); setSortDirection("asc"); }
        setCurrentPage(1);
    };
    const getSortIndicator = (field: SortField) => {
        if (sortField !== field) return "";
        return sortDirection === "asc" ? " ▲" : " ▼";
    };











    const availableBrands = React.useMemo(() => {
        const map = new Map<string, number>();
        products.forEach(p => {
            const brand = p.brandName || "No Brand";
            map.set(brand, (map.get(brand) || 0) + 1);
        });
        return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    }, [products]);

    const availableCategories = React.useMemo(() => {
        const map = new Map<string, number>();
        products.forEach(p => {
            const cat = p.categoryName || "No Category";
            map.set(cat, (map.get(cat) || 0) + 1);
        });
        return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    }, [products]);

    const priceRange = React.useMemo(() => {
        if (products.length === 0) return { min: 0, max: 0 };
        let min = Infinity, max = -Infinity;
        products.forEach(p => { if (p.priceCents < min) min = p.priceCents; if (p.priceCents > max) max = p.priceCents; });
        return { min: min / 100, max: max / 100 };
    }, [products]);

    const toggleBrand = (brand: string) => {
        setSelectedBrands(prev => {
            const next = new Set(prev);
            if (next.has(brand)) next.delete(brand); else next.add(brand);
            return next;
        });
    };

    const toggleCategory = (category: string) => {
        setSelectedCategories(prev => {
            const next = new Set(prev);
            if (next.has(category)) next.delete(category); else next.add(category);
            return next;
        });
    };

    const applyFilters = () => {
        setActiveBrands(new Set(selectedBrands));
        setActiveCategories(new Set(selectedCategories));
        setActiveMinPrice(minPriceInput);
        setActiveMaxPrice(maxPriceInput);
        setCurrentPage(1);
    };



























    const clearAllFilters = () => {
        setSelectedBrands(new Set());
        setSelectedCategories(new Set());
        setMinPriceInput("");
        setMaxPriceInput("");
        setActiveBrands(new Set());
        setActiveCategories(new Set());
        setActiveMinPrice("");
        setActiveMaxPrice("");
        setCurrentPage(1);
    };

    const hasActiveFilters = activeBrands.size > 0 || activeCategories.size > 0 || activeMinPrice !== "" || activeMaxPrice !== "";
    const hasDraftChanges = (
        !setsEqual(selectedBrands, activeBrands) ||
        !setsEqual(selectedCategories, activeCategories) ||
        minPriceInput !== activeMinPrice ||
        maxPriceInput !== activeMaxPrice
    );

    const filteredProducts = products.filter(p => {
        if (activeSearchTerm) {
            const term = activeSearchTerm.toLowerCase();
            const matchesSearch =
                p.name.toLowerCase().includes(term) ||
                (p.sku && p.sku.toLowerCase().includes(term)) ||
                (p.brandName && p.brandName.toLowerCase().includes(term)) ||
                (p.categoryName && p.categoryName.toLowerCase().includes(term));
            if (!matchesSearch) return false;
        }

        if (activeBrands.size > 0) {
            const brand = p.brandName || "No Brand";
            if (!activeBrands.has(brand)) return false;
        }

        if (activeCategories.size > 0) {
            const cat = p.categoryName || "No Category";
            if (!activeCategories.has(cat)) return false;
        }

        const priceEur = p.priceCents / 100;
        if (activeMinPrice !== "") {
            const min = parseFloat(activeMinPrice);
            if (!isNaN(min) && priceEur < min) return false;
        }
        if (activeMaxPrice !== "") {
            const max = parseFloat(activeMaxPrice);
            if (!isNaN(max) && priceEur > max) return false;
        }

        return true;
    });

    // 
    const sortedProducts = [...filteredProducts].sort((a, b) => {
        if (!sortField) return 0;
        let cmp = 0;
        switch (sortField) {
            case "name": cmp = a.name.toLowerCase().localeCompare(b.name.toLowerCase()); break;
            case "price": cmp = a.priceCents - b.priceCents; break;
            case "stock": cmp = (a.stock - a.reservedStock) - (b.stock - b.reservedStock); break;
            case "category": cmp = (a.categoryName || "").localeCompare(b.categoryName || ""); break;
            case "brand": cmp = (a.brandName || "").localeCompare(b.brandName || ""); break;
        }
        return sortDirection === "asc" ? cmp : -cmp;
    });

    const totalPages = Math.max(1, Math.ceil(sortedProducts.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * pageSize;
    const paginatedProducts = sortedProducts.slice(startIndex, startIndex + pageSize);

    const handlePageSizeChange = (newSize: number) => { setPageSize(newSize); setCurrentPage(1); };

    const handleEditClick = (p: ProductAccount) => {
        setEditingProduct({
            id: p.id, name: p.name, sku: p.sku || "",
            description: p.description || "", priceCents: p.priceCents,
            currency: p.currency, stock: p.stock,
            brandId: p.brandId, categoryId: p.categoryId,
            images: p.images
                ? [...p.images].sort((a, b) => a.sortOrder - b.sortOrder).map(img => ({ ...img }))
                : [],
        });
        setEditError(null);
        setRenamingImageIdx(null);
        setRenameValue("");
    };

    const handleEditSave = async () => {
        if (!editingProduct) return;
        setIsSaving(true); setEditError(null);
        try {
            const response = await fetchWithAuth(buildApiUrl(`admin/products/${editingProduct.id}`), {
                method: "PATCH",
                body: JSON.stringify({
                    name: editingProduct.name.trim() || undefined,
                    sku: editingProduct.sku.trim() || undefined,
                    description: editingProduct.description.trim() || undefined,
                    priceCents: editingProduct.priceCents,
                    currency: editingProduct.currency,
                    stock: editingProduct.stock,
                    brandId: editingProduct.brandId,
                    categoryId: editingProduct.categoryId,
                    images: editingProduct.images.map((img, idx) => ({
                        url: img.url,
                        alt: img.alt || null,
                        sortOrder: idx,
                    })),
                }),
            });
            if (!response.ok) {
                let msg = "Failed to update product";
                try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* default */ }
                throw new Error(msg);
            }
            setEditingProduct(null);
            await fetchProducts();
        } catch (err: unknown) {
            setEditError(err instanceof Error ? err.message : "Failed to update product");
        } finally { setIsSaving(false); }
    };

    const handleOpenCreateModal = () => {
        setNewProduct({ name: "", sku: "", description: "", priceCents: "", currency: "EUR", stock: "0", brandId: "", categoryId: "", images: [] });
        setCreateError(null); setCreateSuccess(null); setShowCreateModal(true);
    };

    const handleCreateProduct = async () => {
        setIsCreating(true); setCreateError(null); setCreateSuccess(null);
        try {
            const priceCents = Math.round(parseFloat(newProduct.priceCents) * 100);
            if (isNaN(priceCents) || priceCents <= 0) throw new Error("Price must be a positive number");
            const stock = parseInt(newProduct.stock);
            if (isNaN(stock) || stock < 0) throw new Error("Stock must be zero or positive");

            const response = await fetchWithAuth(buildApiUrl("admin/products"), {
                method: "POST",
                body: JSON.stringify({
                    name: newProduct.name.trim(),
                    sku: newProduct.sku.trim() || null,
                    description: newProduct.description.trim() || null,
                    priceCents,
                    currency: newProduct.currency,
                    stock,
                    brandId: newProduct.brandId ? parseInt(newProduct.brandId) : null,
                    categoryId: newProduct.categoryId ? parseInt(newProduct.categoryId) : null,
                    images: newProduct.images
                        .filter(img => img.url.trim())
                        .map((img, idx) => ({
                            url: img.url,
                            alt: img.alt || null,
                            sortOrder: idx,
                        })),
                }),
            });
            if (!response.ok) {
                let msg = "Failed to create product";
                try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* default */ }
                throw new Error(msg);
            }
            setCreateSuccess("Product created successfully.");
            setTimeout(async () => { setShowCreateModal(false); setCreateSuccess(null); await fetchProducts(); }, 1500);
        } catch (err: unknown) {
            setCreateError(err instanceof Error ? err.message : "Failed to create product");
        } finally { setIsCreating(false); }
    };

    const handleDeleteConfirm = async () => {
        if (deletingProductId === null) return;
        setIsDeleting(true); setError(null); setDeleteError(null);
        try {
            const url = buildApiUrl(`admin/products/${deletingProductId}`);
            const response = await fetchWithAuth(url, { method: "DELETE" });
            if (!response.ok) {
                let msg = "Failed to delete product";
                let errorPayload: unknown = null;
                let rawErrorText = "";
                try {
                    errorPayload = await response.json();
                    if (errorPayload && typeof errorPayload === "object") {
                        const d = errorPayload as { message?: string; error?: string; detail?: string; title?: string };
                        msg = d.detail || d.message || d.error || d.title || msg;
                    }
                } catch {
                    try {
                        rawErrorText = await response.text();
                        if (rawErrorText) msg = rawErrorText;
                    } catch {
                    }
                }
                console.groupCollapsed("[ProductManagement] Failed to delete product");
                console.error("Delete request info:", { productId: deletingProductId, method: "DELETE", url });
                console.error("Response info:", { status: response.status, statusText: response.statusText, ok: response.ok });
                if (errorPayload !== null) console.error("Response JSON body:", errorPayload);
                if (rawErrorText) console.error("Response text body:", rawErrorText);
                console.groupEnd();
                if (
                    response.status === 409 &&
                    /connected to one or more orders|order history|connected to .*order/i.test(msg)
                ) {
                    msg = "This product cannot be deleted because it is linked to one or more orders.";
                } else if (response.status === 409 && msg.trim().toLowerCase() === "conflict") {
                    msg = "This product cannot be deleted because it is linked to one or more orders.";
                }
                throw new Error(msg);
            }
            setDeletingProductId(null);
            setDeleteError(null);
            await fetchProducts();
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to delete product";
            setDeleteError(message);
            setError(message);
        } finally { setIsDeleting(false); }
    };

    const handleCatalogCreate = async (name: string) => {
        const endpoint = catalogManagerType === "brands" ? "admin/products/brands" : "admin/products/categories";
        const response = await fetchWithAuth(buildApiUrl(endpoint), {
            method: "POST",
            body: JSON.stringify({ name }),
        });
        if (!response.ok) {
            let msg = "Failed to create";
            try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* default */ }
            throw new Error(msg);
        }
        await fetchBrandsAndCategories();
        await fetchProducts();
    };

    const handleCatalogUpdate = async (id: number, name: string) => {
        const endpoint = catalogManagerType === "brands" ? `admin/products/brands/${id}` : `admin/products/categories/${id}`;
        const response = await fetchWithAuth(buildApiUrl(endpoint), {
            method: "PUT",
            body: JSON.stringify({ name }),
        });
        if (!response.ok) {
            let msg = "Failed to update";
            try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* default */ }
            throw new Error(msg);
        }
        await fetchBrandsAndCategories();
        await fetchProducts();
    };

    const handleCatalogDelete = async (id: number) => {
        const endpoint = catalogManagerType === "brands" ? `admin/products/brands/${id}` : `admin/products/categories/${id}`;
        const entityType = catalogManagerType === "brands" ? "brand" : "category";
        const url = buildApiUrl(endpoint);
        const response = await fetchWithAuth(url, { method: "DELETE" });
        if (!response.ok) {
            let msg = "Failed to delete";
            let errorPayload: unknown = null;
            let rawErrorText = "";
            try {
                errorPayload = await response.json();
                if (errorPayload && typeof errorPayload === "object") {
                    const d = errorPayload as { message?: string; error?: string };
                    msg = d.message || d.error || msg;
                }
            } catch {
                try {
                    rawErrorText = await response.text();
                    if (rawErrorText) msg = rawErrorText;
                } catch {
                }
            }
            console.groupCollapsed(`[ProductManagement] Failed to delete ${entityType}`);
            console.error("Delete request info:", { id, entityType, method: "DELETE", url });
            console.error("Response info:", { status: response.status, statusText: response.statusText, ok: response.ok });
            if (errorPayload !== null) console.error("Response JSON body:", errorPayload);
            if (rawErrorText) console.error("Response text body:", rawErrorText);
            console.groupEnd();
            throw new Error(msg);
        }
        await fetchBrandsAndCategories();
        await fetchProducts();
    };

    // !!!!!!!!!!!!!!!!!!!!!!!!!! Bulk Upload abifunktsioonid !!!!!!!!!!!!!!!!!!!!!!!!!! 

    const closeBulkUpload = () => {
        setShowBulkUpload(false);
        setBulkStep(1);
        setBulkDataFile(null);
        setBulkParsedProducts([]);
        setBulkParseError(null);
        setBulkImagesZip(null);
        setBulkIsProcessing(false);
        setBulkResult(null);
        setBulkError(null);
    };

    // CSV värk nüüd üle testida
    const parseCsvRows = (content: string): string[][] => {
        const rows: string[][] = [];
        let currentRow: string[] = [];
        let field = "";
        let inQuotes = false;
        for (let i = 0; i < content.length; i++) {
            const c = content[i];
            if (inQuotes) {
                if (c === '"') {
                    if (i + 1 < content.length && content[i + 1] === '"') {
                        field += '"';
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    field += c;
                }
            } else {
                if (c === '"') {
                    inQuotes = true;
                } else if (c === ',') {
                    currentRow.push(field);
                    field = "";
                } else if (c === '\n') {
                    currentRow.push(field);
                    field = "";
                    rows.push(currentRow);
                    currentRow = [];
                } else if (c !== '\r') {
                    field += c;
                }
            }
        }
        if (field.length > 0 || currentRow.length > 0) {
            currentRow.push(field);
            rows.push(currentRow);
        }
        return rows;
    };

    const parseCsvContent = (content: string): BulkProductEntry[] => {
        const rows = parseCsvRows(content);
        if (rows.length < 2) throw new Error("CSV must have a header row and at least one data row");

        const header = rows[0].map(h => h.trim().toLowerCase());
        const nameIdx = header.indexOf("name");
        const priceIdx = header.indexOf("pricecents");
        if (nameIdx === -1) throw new Error("CSV must have a 'name' column");
        if (priceIdx === -1) throw new Error("CSV must have a 'priceCents' column");

        const skuIdx = header.indexOf("sku");
        const descIdx = header.indexOf("description");
        const currencyIdx = header.indexOf("currency");
        const stockIdx = header.indexOf("stock");
        const brandIdx = header.indexOf("brandid");
        const catIdx = header.indexOf("categoryid");
        const imagesIdx = header.indexOf("images");

        const getField = (row: string[], idx: number): string | null => {
            if (idx < 0 || idx >= row.length) return null;
            const v = row[idx].trim();
            return v === "" ? null : v;
        };
        const parseIntOrNull = (val: string | null): number | null => {
            if (!val) return null;
            const n = parseInt(val);
            return isNaN(n) ? null : n;
        };

        const entries: BulkProductEntry[] = [];
        for (let r = 1; r < rows.length; r++) {
            const row = rows[r];
            if (row.length === 0 || (row.length === 1 && row[0].trim() === "")) continue;

            const name = getField(row, nameIdx);
            if (!name) throw new Error(`Row ${r + 1}: 'name' is required`);

            const priceStr = getField(row, priceIdx);
            const priceCents = parseInt(priceStr || "");
            if (isNaN(priceCents) || priceCents <= 0) throw new Error(`Row ${r + 1}: 'priceCents' must be a positive integer`);

            const imagesStr = getField(row, imagesIdx);
            const images = imagesStr ? imagesStr.split(";").map(s => s.trim()).filter(Boolean) : [];

            entries.push({
                sku: getField(row, skuIdx) || "",
                name,
                description: getField(row, descIdx) || "",
                priceCents,
                currency: getField(row, currencyIdx) || "EUR",
                stock: parseInt(getField(row, stockIdx) || "0") || 0,
                brandId: parseIntOrNull(getField(row, brandIdx)),
                categoryId: parseIntOrNull(getField(row, catIdx)),
                images,
            });
        }
        return entries;
    };

    const parseJsonContent = (content: string): BulkProductEntry[] => {
        const data = JSON.parse(content);
        if (!Array.isArray(data)) throw new Error("JSON must be an array of products");

        return data.map((item: Record<string, unknown>, idx: number) => {
            if (!item.name || typeof item.name !== "string") throw new Error(`Item ${idx + 1}: 'name' is required`);
            if (!item.priceCents || typeof item.priceCents !== "number" || item.priceCents <= 0) throw new Error(`Item ${idx + 1}: 'priceCents' must be a positive number`);

            let images: string[] = [];
            if (Array.isArray(item.images)) {
                images = (item.images as unknown[]).filter((img): img is string => typeof img === "string" && img.trim() !== "").map((img: string) => img.trim());
            }

            return {
                sku: (item.sku as string) || "",
                name: item.name as string,
                description: (item.description as string) || "",
                priceCents: item.priceCents as number,
                currency: (item.currency as string) || "EUR",
                stock: (item.stock as number) || 0,
                brandId: (item.brandId as number) || null,
                categoryId: (item.categoryId as number) || null,
                images,
            };
        });
    };

    const handleBulkDataFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setBulkDataFile(file);
        setBulkParseError(null);
        setBulkParsedProducts([]);

        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const content = ev.target?.result as string;
                const isJson = file.name.toLowerCase().endsWith(".json");
                const entries = isJson ? parseJsonContent(content) : parseCsvContent(content);
                setBulkParsedProducts(entries);
            } catch (err) {
                setBulkParseError(err instanceof Error ? err.message : "Failed to parse file");
            }
        };
        reader.onerror = () => setBulkParseError("Failed to read file");
        reader.readAsText(file);
    };

    const handleBulkImagesZipSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        setBulkImagesZip(file || null);
    };

    const bulkReferencedImages = React.useMemo(() => {
        const set = new Set<string>();
        bulkParsedProducts.forEach(p => p.images.forEach(img => set.add(img)));
        return set;
    }, [bulkParsedProducts]);

    const handleBulkImport = async () => {
        if (!bulkDataFile || bulkParsedProducts.length === 0) return;
        setBulkIsProcessing(true);
        setBulkError(null);
        setBulkResult(null);

        try {
            let token = await getToken();
            if (!token) throw new Error("Not authenticated");

            const formData = new FormData();
            formData.append("dataFile", bulkDataFile);
            if (bulkImagesZip) {
                formData.append("imagesZip", bulkImagesZip);
            }

            let response = await fetch(buildApiUrl("admin/products/bulk-upload"), {
                method: "POST",
                headers: { "Authorization": `Bearer ${token}` },
                body: formData,
            });

            if (response.status === 401) {
                token = await refreshAccessToken();
                if (!token) { logout(); throw new Error("Session expired. Please log in again."); }
                response = await fetch(buildApiUrl("admin/products/bulk-upload"), {
                    method: "POST",
                    headers: { "Authorization": `Bearer ${token}` },
                    body: formData,
                });
            }

            if (!response.ok) {
                let msg = "Bulk upload failed";
                try { const d = await response.json(); msg = d.message || d.error || msg; } catch { /* default */ }
                throw new Error(msg);
            }

            const result: BulkUploadResult = await response.json();
            setBulkResult(result);
            await fetchProducts();
        } catch (err) {
            setBulkError(err instanceof Error ? err.message : "Bulk upload failed");
        } finally {
            setBulkIsProcessing(false);
        }
    };

    return (
        <main className="product-management-page">
            <div className="pm-container">
                <div className="pm-header">
                    <h1>Product Management</h1>
                    <p>View, edit, and manage the product catalog.</p>
                </div>

                {error && (
                    <div className="pm-error">
                        <p>{error}</p>
                        <button onClick={fetchProducts} className="pm-retry-button">Retry</button>
                    </div>
                )}

                {/* ----------------------yyyyyyyyyyyyyyyyyyyyyyyy-------------- */}


                {/* ------------------------------------ */}
                <div className="pm-toolbar">
                    <form className="pm-search" onSubmit={(e) => { e.preventDefault(); setActiveSearchTerm(searchInput); setCurrentPage(1); }}>
                        <input type="text" placeholder="Search by name, SKU, brand, or category..."
                            value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="pm-search-input" />
                        <button type="submit" className="pm-search-button">Search</button>
                        {activeSearchTerm && (
                            <button className="pm-search-clear" onClick={() => { setSearchInput(""); setActiveSearchTerm(""); setCurrentPage(1); }} type="button">Clear</button>
                        )}
                    </form>
                    <div className="pm-stats">
                        <span className="pm-count">{filteredProducts.length} {filteredProducts.length === 1 ? "product" : "products"}{(activeSearchTerm || hasActiveFilters) && " found"}</span>
                        <button onClick={handleOpenCreateModal} className="pm-create-button" type="button">+ Add Product</button>
                        <button onClick={() => setShowBulkUpload(true)} className="pm-bulk-upload-button" type="button">Bulk Upload</button>
                        <button onClick={fetchProducts} className="pm-refresh-button" disabled={isLoading}>{isLoading ? "Loading..." : "Refresh"}</button>
                    </div>
                </div>







                <div className="pm-filters-panel">
                        <div className="pm-filters-header">
                            <span className="pm-filters-title">Filters</span>
                        </div>
                        <div className="pm-filters-body">
                            <div className="pm-filter-group">
                                <div className="pm-filter-group-header">
                                    <h3 className="pm-filter-group-title">Brand</h3>
                                    <button className="pm-manage-catalog-btn" onClick={() => setCatalogManagerType("brands")} type="button">Manage</button>
                                </div>
                                <div className="pm-filter-options">
                                    {availableBrands.map(([brand, count]) => (
                                        <label key={brand} className="pm-filter-checkbox">
                                            <input type="checkbox" checked={selectedBrands.has(brand)} onChange={() => toggleBrand(brand)} />
                                            <span className="pm-filter-label">{brand}</span>
                                            <span className="pm-filter-count">({count})</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="pm-filter-group">
                                <div className="pm-filter-group-header">
                                    <h3 className="pm-filter-group-title">Category</h3>
                                    <button className="pm-manage-catalog-btn" onClick={() => setCatalogManagerType("categories")} type="button">Manage</button>
                                </div>
                                <div className="pm-filter-options">
                                    {availableCategories.map(([category, count]) => (
                                        <label key={category} className="pm-filter-checkbox">
                                            <input type="checkbox" checked={selectedCategories.has(category)} onChange={() => toggleCategory(category)} />
                                            <span className="pm-filter-label">{category}</span>
                                            <span className="pm-filter-count">({count})</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="pm-filter-group">
                                <h3 className="pm-filter-group-title">Price (EUR)</h3>
                                <div className="pm-filter-price-range">
                                    <input type="number" className="pm-filter-price-input" placeholder={priceRange.min.toFixed(0)}
                                        value={minPriceInput} onChange={(e) => setMinPriceInput(e.target.value)} min={0} step="0.01" />
                                    <span className="pm-filter-price-separator">-</span>
                                    <input type="number" className="pm-filter-price-input" placeholder={priceRange.max.toFixed(0)}
                                        value={maxPriceInput} onChange={(e) => setMaxPriceInput(e.target.value)} min={0} step="0.01" />
                                </div>
                            </div>
                        </div>
                        <div className="pm-filters-actions">
                            <button className="pm-filters-apply" onClick={applyFilters} disabled={!hasDraftChanges} type="button">Apply Filters</button>
                            {hasActiveFilters && (
                                <button className="pm-filters-clear-all" onClick={clearAllFilters} type="button">Clear all filters</button>
                            )}
                        </div>
                </div>
                {/* Facet filter ei tööta nagu peaks !!! */}

                {isLoading && products.length === 0 ? (
                    <div className="pm-loading">Loading products...</div>
                ) : filteredProducts.length === 0 ? (
                    <div className="pm-empty">{(activeSearchTerm || hasActiveFilters) ? "No products match your search and filters." : "No products found."}</div>
                ) : (
                    <div className="pm-table-wrapper">
                        <table className="pm-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th className="pm-th-sortable" onClick={() => handleSort("name")}>Name{getSortIndicator("name")}</th>
                                    <th className="pm-th-sortable" onClick={() => handleSort("brand")}>Brand{getSortIndicator("brand")}</th>
                                    <th className="pm-th-sortable" onClick={() => handleSort("category")}>Category{getSortIndicator("category")}</th>
                                    <th className="pm-th-sortable" onClick={() => handleSort("price")}>Price{getSortIndicator("price")}</th>
                                    <th className="pm-th-sortable" onClick={() => handleSort("stock")}>Available{getSortIndicator("stock")}</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedProducts.map((product, index) => (
                                    <React.Fragment key={product.id}>
                                        <tr className={expandedProductId === product.id ? "pm-row-expanded" : ""}
                                            onClick={() => setExpandedProductId(expandedProductId === product.id ? null : product.id)}>
                                            <td className="pm-cell-row-number">{startIndex + index + 1}</td>
                                            <td className="pm-cell-name">{product.name}</td>
                                            <td className="pm-cell-brand">{product.brandName || "-"}</td>
                                            <td className="pm-cell-category">{product.categoryName || "-"}</td>
                                            <td className="pm-cell-price">{formatPrice(product.priceCents, product.currency)}</td>
                                            <td className="pm-cell-stock">
                                                <span className={`pm-stock-badge ${(product.stock - product.reservedStock) <= 0 ? "out-of-stock" : (product.stock - product.reservedStock) <= 5 ? "low-stock" : "in-stock"}`}>
                                                    {product.stock - product.reservedStock}
                                                </span>
                                            </td>
                                            <td className="pm-cell-actions" onClick={(e) => e.stopPropagation()}>
                                                <button className="pm-action-edit" onClick={() => handleEditClick(product)}>Edit</button>
                                                <button
                                                    className="pm-action-delete"
                                                    onClick={() => { setDeleteError(null); setDeletingProductId(product.id); }}
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                        {expandedProductId === product.id && (
                                            <tr className="pm-expanded-row">
                                                <td colSpan={7}>
                                                    <div className="pm-expanded-details">
                                                        <div className="pm-detail-item"><span className="pm-detail-label">SKU:</span><span className="pm-detail-value">{product.sku || "Not set"}</span></div>
                                                        <div className="pm-detail-item"><span className="pm-detail-label">Total Stock:</span><span className="pm-detail-value">{product.stock}</span></div>
                                                        <div className="pm-detail-item"><span className="pm-detail-label">Reserved:</span><span className="pm-detail-value">{product.reservedStock}</span></div>
                                                        <div className="pm-detail-item"><span className="pm-detail-label">Rating:</span><span className="pm-detail-value">{product.ratingCount > 0 ? `${product.averageRating.toFixed(1)} (${product.ratingCount} reviews)` : "No ratings"}</span></div>
                                                        {product.description && (
                                                            <div className="pm-detail-item pm-detail-full-width"><span className="pm-detail-label">Description:</span><span className="pm-detail-value pm-detail-description">{product.description}</span></div>
                                                        )}
                                                        <div className="pm-detail-item pm-detail-full-width">
                                                            <span className="pm-detail-label">Images ({product.images.length}):</span>
                                                            {product.images.length === 0 ? (
                                                                <span className="pm-detail-value">No images</span>
                                                            ) : (
                                                                <div className="pm-image-list">
                                                                    {[...product.images]
                                                                        .sort((a, b) => a.sortOrder - b.sortOrder)
                                                                        .map((img, idx) => (
                                                                            <div key={idx} className="pm-image-item">
                                                                                <img src={img.url} alt={img.alt || product.name} className="pm-image-thumbnail" />
                                                                                <div className="pm-image-info">
                                                                                    <span className="pm-image-name">{img.url.split("/").pop() || img.url}</span>
                                                                                    <span className="pm-image-order">Order: {img.sortOrder}</span>
                                                                                    {img.alt && <span className="pm-image-alt">Alt: {img.alt}</span>}
                                                                                </div>
                                                                            </div>
                                                                        ))}
                                                                </div>
                                                            )}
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
                    {/* ----------------------------------TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT-- */}
                    {/* Siin peks lõpppema toodete tabel */}
                )}

                {/* Leheküljenumbrite objekt on loodud aga testimatttttttta */}
                {sortedProducts.length > 0 && (
                    <div className="pm-pagination">
                        <div className="pm-pagination-size">
                            <span>Show</span>
                            <select value={pageSize} onChange={(e) => handlePageSizeChange(Number(e.target.value))} className="pm-page-size-select">
                                {PAGE_SIZE_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <span>per page</span>
                        </div>
                        <div className="pm-pagination-info">{startIndex + 1}–{Math.min(startIndex + pageSize, sortedProducts.length)} of {sortedProducts.length}</div>
                        <div className="pm-pagination-pages">
                            <button className="pm-page-button" onClick={() => setCurrentPage(1)} disabled={safePage === 1}>««</button>
                            <button className="pm-page-button" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={safePage === 1}>«</button>
                            {Array.from({ length: totalPages }, (_, i) => i + 1)
                                .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 2)
                                .reduce<(number | "ellipsis")[]>((acc, p, idx, arr) => {
                                    if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("ellipsis");
                                    acc.push(p); return acc;
                                }, [])
                                .map((item, idx) => item === "ellipsis"
                                    ? <span key={`e-${idx}`} className="pm-page-ellipsis">…</span>
                                    : <button key={item} className={`pm-page-button ${item === safePage ? "active" : ""}`} onClick={() => setCurrentPage(item as number)}>{item}</button>
                                )}
                            <button className="pm-page-button" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}>»</button>
                            <button className="pm-page-button" onClick={() => setCurrentPage(totalPages)} disabled={safePage === totalPages}>»»</button>
                        </div>
                    </div>
                )}

                {editingProduct && (
                    <div className="pm-modal-overlay" onClick={() => !isSaving && setEditingProduct(null)}>
                        <div className="pm-modal" onClick={(e) => e.stopPropagation()}>
                            <h2>Edit Product</h2>
                            {editError && <div className="pm-modal-error"><p>{editError}</p></div>}
                            <div className="pm-modal-form">
                                <div className="pm-modal-field">
                                    <label htmlFor="edit-name">Product Name</label>
                                    <input id="edit-name" type="text" value={editingProduct.name}
                                        onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })} disabled={isSaving} />
                                </div>
                                <div className="pm-modal-field">
                                    <label htmlFor="edit-sku">SKU</label>
                                    <input id="edit-sku" type="text" value={editingProduct.sku}
                                        onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })} disabled={isSaving} placeholder="Optional" />
                                </div>
                                <div className="pm-modal-row">
                                    <div className="pm-modal-field">
                                        <label htmlFor="edit-brand">Brand</label>
                                        <select id="edit-brand" className="pm-modal-select"
                                            value={editingProduct.brandId ?? ""}
                                            onChange={(e) => setEditingProduct({ ...editingProduct, brandId: e.target.value ? parseInt(e.target.value) : null })}
                                            disabled={isSaving}>
                                            <option value="">- None -</option>
                                            {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="pm-modal-field">
                                        <label htmlFor="edit-category">Category</label>
                                        <select id="edit-category" className="pm-modal-select"
                                            value={editingProduct.categoryId ?? ""}
                                            onChange={(e) => setEditingProduct({ ...editingProduct, categoryId: e.target.value ? parseInt(e.target.value) : null })}
                                            disabled={isSaving}>
                                            <option value="">- None -</option>
                                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div className="pm-modal-row">
                                    <div className="pm-modal-field">
                                        <label htmlFor="edit-price">Price (cents)</label>
                                        <input id="edit-price" type="number" value={editingProduct.priceCents}
                                            onChange={(e) => setEditingProduct({ ...editingProduct, priceCents: parseInt(e.target.value) || 0 })} disabled={isSaving} min={1} />
                                    </div>
                                    <div className="pm-modal-field">
                                        <label htmlFor="edit-currency">Currency</label>
                                        <input id="edit-currency" type="text" value={editingProduct.currency}
                                            onChange={(e) => setEditingProduct({ ...editingProduct, currency: e.target.value.toUpperCase() })} disabled={isSaving} maxLength={3} />
                                    </div>
                                    <div className="pm-modal-field">
                                        <label htmlFor="edit-stock">Stock</label>
                                        <input id="edit-stock" type="number" value={editingProduct.stock}
                                            onChange={(e) => setEditingProduct({ ...editingProduct, stock: parseInt(e.target.value) || 0 })} disabled={isSaving} min={0} />
                                    </div>
                                </div>
                                <div className="pm-modal-field">
                                    <label htmlFor="edit-description">Description</label>
                                    <textarea id="edit-description" value={editingProduct.description}
                                        onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })} disabled={isSaving} rows={4} />
                                </div>
                            </div>
                            <div className="pm-modal-actions">
                                <button className="pm-modal-save" onClick={handleEditSave} disabled={isSaving}>{isSaving ? "Saving..." : "Save Changes"}</button>
                                <button className="pm-modal-cancel" onClick={() => setEditingProduct(null)} disabled={isSaving}>Cancel</button>
                            </div>
                            <div className="pm-modal-field pm-modal-images-section">
                                <label>Images ({editingProduct.images.length})</label>
                                    <div className="pm-modal-images">
                                        {editingProduct.images.map((img, idx) => {
                                            const currentFilename = img.url.split("/").pop() || img.url;
                                            const isRenamingThis = renamingImageIdx === idx;
                                            return (
                                            <div key={idx} className="pm-modal-image-row">
                                                <div className="pm-modal-image-arrows">
                                                    <button type="button" className="pm-modal-image-arrow"
                                                        onClick={() => {
                                                            if (idx === 0) return;
                                                            const updated = [...editingProduct.images];
                                                            [updated[idx - 1], updated[idx]] = [updated[idx], updated[idx - 1]];
                                                            setEditingProduct({ ...editingProduct, images: updated });
                                                            // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ
                                                            // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ
                                                            // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ
                                                            // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ
                                                            // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ
                                                            // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ
                                                            // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ
                                                            // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ













                                                            if (renamingImageIdx === idx) setRenamingImageIdx(idx - 1);
                                                            else if (renamingImageIdx === idx - 1) setRenamingImageIdx(idx);
                                                        }}
                                                        disabled={isSaving || isRenaming || isDeletingImage || idx === 0}
                                                        title="Move up">▲</button>
                                                    <button type="button" className="pm-modal-image-arrow"
                                                        onClick={() => {
                                                            if (idx === editingProduct.images.length - 1) return;
                                                            const updated = [...editingProduct.images];
                                                            [updated[idx], updated[idx + 1]] = [updated[idx + 1], updated[idx]];
                                                            setEditingProduct({ ...editingProduct, images: updated });
                                                            if (renamingImageIdx === idx) setRenamingImageIdx(idx + 1);
                                                            else if (renamingImageIdx === idx + 1) setRenamingImageIdx(idx);
                                                        }}
                                                        disabled={isSaving || isRenaming || isDeletingImage || idx === editingProduct.images.length - 1}
                                                        title="Move down">▼</button>
                                                </div>
                                                {img.url && <img src={img.url} alt={img.alt || editingProduct.name} className="pm-modal-image-thumb" />}
                                                <div className="pm-modal-image-details">
                                                    {isRenamingThis ? (
                                                        <div className="pm-modal-image-rename-row">
                                                            <input
                                                                type="text"
                                                                value={renameValue}
                                                                onChange={(e) => setRenameValue(e.target.value)}
                                                                disabled={isRenaming}
                                                                className="pm-modal-image-rename-input"
                                                                placeholder="New filename"
                                                                autoFocus
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Escape") {
                                                                        setRenamingImageIdx(null);
                                                                        setRenameValue("");
                                                                    }
                                                                }}
                                                            />
                                                            <button
                                                                type="button"
                                                                className="pm-modal-image-rename-save"
                                                                disabled={isRenaming || !renameValue.trim() || renameValue.trim() === currentFilename}
                                                                onClick={async () => {
                                                                    setIsRenaming(true);
                                                                    setEditError(null);
                                                                    try {
                                                                        const { url: newUrl } = await renameImageFile(currentFilename, renameValue.trim());
                                                                        setEditingProduct(prev => {
                                                                            if (!prev) return prev;
                                                                            const updated = [...prev.images];
                                                                            updated[idx] = { ...updated[idx], url: newUrl };
                                                                            return { ...prev, images: updated };
                                                                        });
                                                                        setRenamingImageIdx(null);
                                                                        setRenameValue("");
                                                                        await fetchProducts();
                                                                    } catch (err) {
                                                                        setEditError(err instanceof Error ? err.message : "Rename failed");
                                                                    } finally {
                                                                        setIsRenaming(false);
                                                                    }
                                                                }}
                                                            >
                                                                {isRenaming ? "Saving..." : "Save"}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="pm-modal-image-rename-cancel"
                                                                disabled={isRenaming}
                                                                onClick={() => { setRenamingImageIdx(null); setRenameValue(""); }}
                                                            >
                                                                Cancel
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className="pm-modal-image-filename" title={img.url}>{currentFilename}</span>
                                                    )}
                                                    <input type="text" value={img.alt || ""}
                                                        onChange={(e) => {
                                                            const updated = [...editingProduct.images];
                                                            updated[idx] = { ...updated[idx], alt: e.target.value };
                                                            setEditingProduct({ ...editingProduct, images: updated });
                                                        }}
                                                        placeholder="Alt text" disabled={isSaving || isRenaming || isDeletingImage} className="pm-modal-image-alt-input" />
                                                </div>
                                                <div className="pm-modal-image-actions">
                                                    <button type="button" className="pm-modal-image-rename-btn"
                                                        onClick={() => {
                                                            setRenamingImageIdx(idx);
                                                            setRenameValue(currentFilename);
                                                        }}
                                                        disabled={isSaving || isRenaming || isDeletingImage}
                                                        title="Rename file on disk">Rename File</button>
                                                    <button type="button" className="pm-modal-image-delete-btn"
                                                        onClick={async () => {
                                                            if (!window.confirm(`Permanently delete "${currentFilename}" from the server? This cannot be undone.`)) return;
                                                            setIsDeletingImage(true);
                                                            setEditError(null);
                                                            try {
                                                                await deleteImageFile(currentFilename);
                                                                setEditingProduct(prev => {
                                                                    if (!prev) return prev;
                                                                    const updated = prev.images.filter((_, i) => i !== idx);
                                                                    return { ...prev, images: updated };
                                                                });












                                                                if (renamingImageIdx !== null) {
                                                                    if (renamingImageIdx === idx) { setRenamingImageIdx(null); setRenameValue(""); }
                                                                    else if (renamingImageIdx > idx) setRenamingImageIdx(renamingImageIdx - 1);
                                                                }
                                                                // Siia peab hiljem looma värskendamise
                                                                await fetchProducts();
                                                            } catch (err) {
                                                                setEditError(err instanceof Error ? err.message : "Delete failed");
                                                            } finally {
                                                                setIsDeletingImage(false);
                                                            }
                                                        }}
                                                        disabled={isSaving || isRenaming || isDeletingImage}
                                                        title="Delete file from server">Delete Image</button>
                                                </div>
                                            </div>
                                            );
                                        })}
                                        <div
                                            className="pm-modal-image-dropzone"
                                            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                                            onDragEnter={(e) => { e.preventDefault(); e.currentTarget.classList.add("dragging"); }}
                                            onDragLeave={(e) => { e.currentTarget.classList.remove("dragging"); }}
                                            onDrop={async (e) => {
                                                e.preventDefault();
                                                e.currentTarget.classList.remove("dragging");
                                                if (isSaving) return;
                                                const file = e.dataTransfer.files[0];
                                                if (!file || !file.type.startsWith("image/")) {
                                                    setEditError("Please drop an image file (png, jpg, gif, svg).");
                                                    return;
                                                }
                                                try {
                                                    const { url, filename } = await uploadImage(file);
                                                    setEditingProduct(prev => {
                                                        if (!prev) return prev;
                                                        return {
                                                            ...prev,
                                                            images: [...prev.images, {
                                                                url,
                                                                alt: filename.replace(/\.[^.]+$/, ""),
                                                                sortOrder: prev.images.length,
                                                            }],
                                                        };
                                                    });
                                                } catch (err) {
                                                    setEditError(err instanceof Error ? err.message : "Upload failed");
                                                }
                                            }}
                                        >
                                            Drag image here to upload
                                        </div>
                                    </div>
                                </div>
                        </div>
                    </div>
                )}

                {/*   */}
                {deletingProductId !== null && (
                    <div className="pm-modal-overlay" onClick={() => { if (!isDeleting) { setDeletingProductId(null); setDeleteError(null); } }}>
                        <div className="pm-modal pm-modal-delete" onClick={(e) => e.stopPropagation()}>
                            <h2>Delete Product</h2>
                            {deleteError && <div className="pm-modal-error"><p>{deleteError}</p></div>}
                            <p className="pm-delete-warning">Are you sure you want to delete this product? This action cannot be undone.</p>
                            <div className="pm-modal-actions">
                                <button className="pm-modal-delete-confirm" onClick={handleDeleteConfirm} disabled={isDeleting}>{isDeleting ? "Deleting..." : "Yes, Delete Product"}</button>
                                <button className="pm-modal-cancel" onClick={() => { setDeletingProductId(null); setDeleteError(null); }} disabled={isDeleting}>Cancel</button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Hljem peab siia looma võimekuse modal unselectida */}
                {showCreateModal && (
                    <div className="pm-modal-overlay" onClick={() => !isCreating && !createSuccess && setShowCreateModal(false)}>
                        <div className="pm-modal" onClick={(e) => e.stopPropagation()}>
                            <h2>Add New Product</h2>
                            {createError && <div className="pm-modal-error"><p>{createError}</p></div>}
                            {createSuccess && <div className="pm-modal-success"><p>{createSuccess}</p></div>}
                            <div className="pm-modal-form">
                                <div className="pm-modal-field">
                                    <label htmlFor="create-name">Product Name</label>
                                    <input id="create-name" type="text" value={newProduct.name}
                                        onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} disabled={isCreating || !!createSuccess} placeholder="Product name" />
                                </div>
                                <div className="pm-modal-field">
                                    <label htmlFor="create-sku">SKU (optional)</label>
                                    <input id="create-sku" type="text" value={newProduct.sku}
                                        onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })} disabled={isCreating || !!createSuccess} placeholder="e.g. LAPTOP-001" />
                                </div>
                                <div className="pm-modal-row">
                                    <div className="pm-modal-field">
                                        <label htmlFor="create-brand">Brand</label>
                                        <select id="create-brand" className="pm-modal-select"
                                            value={newProduct.brandId}
                                            onChange={(e) => setNewProduct({ ...newProduct, brandId: e.target.value })}
                                            disabled={isCreating || !!createSuccess}>
                                            <option value="">- None -</option>
                                            {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="pm-modal-field">
                                        <label htmlFor="create-category">Category</label>
                                        <select id="create-category" className="pm-modal-select"
                                            value={newProduct.categoryId}
                                            onChange={(e) => setNewProduct({ ...newProduct, categoryId: e.target.value })}
                                            disabled={isCreating || !!createSuccess}>
                                            <option value="">- None -</option>
                                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div className="pm-modal-row">
                                    <div className="pm-modal-field">
                                        <label htmlFor="create-price">Price (EUR)</label>
                                        <input id="create-price" type="number" step="0.01" min="0.01" value={newProduct.priceCents}
                                            onChange={(e) => setNewProduct({ ...newProduct, priceCents: e.target.value })} disabled={isCreating || !!createSuccess} placeholder="99.99" />
                                    </div>
                                    <div className="pm-modal-field">
                                        <label htmlFor="create-currency">Currency</label>
                                        <input id="create-currency" type="text" value={newProduct.currency}
                                            onChange={(e) => setNewProduct({ ...newProduct, currency: e.target.value.toUpperCase() })} disabled={isCreating || !!createSuccess} maxLength={3} />
                                    </div>
                                    <div className="pm-modal-field">
                                        <label htmlFor="create-stock">Stock</label>
                                        <input id="create-stock" type="number" min="0" value={newProduct.stock}
                                            onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })} disabled={isCreating || !!createSuccess} placeholder="0" />
                                    </div>
                                </div>
                                <div className="pm-modal-field">
                                    <label htmlFor="create-description">Description (optional)</label>
                                    <textarea id="create-description" value={newProduct.description}
                                        onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} disabled={isCreating || !!createSuccess} rows={4} placeholder="Product description..." />
                                </div>
                                <div className="pm-modal-field">
                                    <label>Images ({newProduct.images.length})</label>
                                    <div className="pm-modal-images">
                                        {newProduct.images.map((img, idx) => (
                                            <div key={idx} className="pm-modal-image-row">
                                                <div className="pm-modal-image-arrows">
                                                    <button type="button" className="pm-modal-image-arrow"
                                                        onClick={() => {
                                                            if (idx === 0) return;
                                                            const updated = [...newProduct.images];
                                                            [updated[idx - 1], updated[idx]] = [updated[idx], updated[idx - 1]];
                                                            setNewProduct({ ...newProduct, images: updated });
                                                        }}
                                                        disabled={isCreating || !!createSuccess || idx === 0}
                                                        title="Move up">▲</button>
                                                    <button type="button" className="pm-modal-image-arrow"
                                                        onClick={() => {
                                                            if (idx === newProduct.images.length - 1) return;
                                                            const updated = [...newProduct.images];
                                                            [updated[idx], updated[idx + 1]] = [updated[idx + 1], updated[idx]];
                                                            setNewProduct({ ...newProduct, images: updated });
                                                        }}
                                                        disabled={isCreating || !!createSuccess || idx === newProduct.images.length - 1}
                                                        title="Move down">▼</button>
                                                </div>
                                                {img.url && <img src={img.url} alt={img.alt || newProduct.name || "Product image"} className="pm-modal-image-thumb" />}
                                                <input type="text" value={img.url}
                                                    onChange={(e) => {
                                                        const updated = [...newProduct.images];
                                                        updated[idx] = { ...updated[idx], url: e.target.value };
                                                        setNewProduct({ ...newProduct, images: updated });
                                                    }}
                                                    placeholder="Image URL" disabled={isCreating || !!createSuccess} className="pm-modal-image-url" />
                                                <input type="text" value={img.alt || ""}
                                                    onChange={(e) => {
                                                        const updated = [...newProduct.images];
                                                        updated[idx] = { ...updated[idx], alt: e.target.value };
                                                        setNewProduct({ ...newProduct, images: updated });
                                                    }}
                                                    placeholder="Alt text" disabled={isCreating || !!createSuccess} className="pm-modal-image-alt-input" />
                                                <button type="button" className="pm-modal-image-remove"
                                                    onClick={() => {
                                                        const updated = newProduct.images.filter((_, i) => i !== idx);
                                                        setNewProduct({ ...newProduct, images: updated });
                                                    }}
                                                    disabled={isCreating || !!createSuccess}>✕</button>
                                            </div>
                                        ))}
                                        <div
                                            className="pm-modal-image-dropzone"
                                            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                                            onDragEnter={(e) => { e.preventDefault(); e.currentTarget.classList.add("dragging"); }}
                                            onDragLeave={(e) => { e.currentTarget.classList.remove("dragging"); }}
                                            onDrop={async (e) => {
                                                e.preventDefault();
                                                e.currentTarget.classList.remove("dragging");
                                                if (isCreating || !!createSuccess) return;
                                                const file = e.dataTransfer.files[0];
                                                if (!file || !file.type.startsWith("image/")) {
                                                    setCreateError("Please drop an image file (png, jpg, gif, svg).");
                                                    return;
                                                }
                                                try {
                                                    const { url, filename } = await uploadImage(file);
                                                    setNewProduct(prev => ({
                                                        ...prev,
                                                        images: [...prev.images, {
                                                            url,
                                                            alt: filename.replace(/\.[^.]+$/, ""),
                                                            sortOrder: prev.images.length,
                                                        }],
                                                    }));
                                                } catch (err) {
                                                    setCreateError(err instanceof Error ? err.message : "Upload failed");
                                                }
                                            }}
                                        >
                                            Drag image here to upload
                                        </div>
                                    </div>
                                </div>
                            </div>
                            {!createSuccess && (
                                <div className="pm-modal-actions">
                                    <button className="pm-modal-create-confirm" onClick={handleCreateProduct}
                                        disabled={isCreating || !newProduct.name.trim() || !newProduct.priceCents}>
                                        {isCreating ? "Creating..." : "Create Product"}
                                    </button>
                                    <button className="pm-modal-cancel" onClick={() => setShowCreateModal(false)} disabled={isCreating}>Cancel</button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
                {showBulkUpload && (
                    <div className="pm-modal-overlay" onClick={() => !bulkIsProcessing && closeBulkUpload()}>
                        <div className="pm-modal pm-modal-wide" onClick={(e) => e.stopPropagation()}>
                            <h2>Bulk Upload Products</h2>

                            <div className="bulk-steps">
                                <div className={`bulk-step ${bulkStep >= 1 ? "active" : ""} ${bulkStep > 1 ? "completed" : ""}`}>
                                    <span className="bulk-step-number">1</span>
                                    <span className="bulk-step-label">Upload Data</span>
                                </div>
                                <div className={`bulk-step-connector ${bulkStep > 1 ? "active" : ""}`} />
                                <div className={`bulk-step ${bulkStep >= 2 ? "active" : ""} ${bulkStep > 2 ? "completed" : ""}`}>
                                    <span className="bulk-step-number">2</span>
                                    <span className="bulk-step-label">Upload Images</span>
                                </div>
                                <div className={`bulk-step-connector ${bulkStep > 2 ? "active" : ""}`} />
                                <div className={`bulk-step ${bulkStep >= 3 ? "active" : ""}`}>
                                    <span className="bulk-step-number">3</span>
                                    <span className="bulk-step-label">Review & Import</span>
                                </div>
                            </div>

                            {bulkStep === 1 && (
                                <div className="bulk-step-content">
                                    <p className="bulk-description">
                                        Upload a CSV or JSON file containing product data.
                                    </p>

                                    <div className="bulk-file-input">
                                        <label className="bulk-file-label">
                                            <span className="bulk-file-label-text">
                                                {bulkDataFile ? bulkDataFile.name : "Choose CSV or JSON file..."}
                                            </span>
                                            <input type="file" accept=".csv,.json" onChange={handleBulkDataFileSelect} className="bulk-file-hidden" />
                                            <span className="bulk-file-browse">Browse</span>
                                        </label>
                                    </div>

                                    {bulkParseError && <div className="pm-modal-error"><p>{bulkParseError}</p></div>}

                                    {bulkParsedProducts.length > 0 && (
                                        <div className="bulk-preview">
                                            <h3 className="bulk-preview-title">Preview ({bulkParsedProducts.length} products)</h3>
                                            {/* Siia peab hiljem looma "bulk upload" võimekus */}
                                            {/* ----------------"""""""""""""------------""""""""""""""""""-------- */}
                                            <div className="bulk-preview-table-wrapper">
                                                <table className="bulk-preview-table">
                                                    <thead>
                                                        <tr>
                                                            <th>#</th>
                                                            <th>Name</th>
                                                            <th>SKU</th>
                                                            <th>Price (cents)</th>
                                                            <th>Stock</th>
                                                            <th>Images</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {bulkParsedProducts.map((p, i) => (
                                                            <tr key={i}>
                                                                <td>{i + 1}</td>
                                                                <td>{p.name}</td>
                                                                <td>{p.sku || "-"}</td>
                                                                <td>{p.priceCents}</td>
                                                                <td>{p.stock}</td>
                                                                <td>{p.images.length > 0 ? p.images.join(", ") : "-"}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                            {/* """"""""""""""""""""""------------------------------------"""""""""""""""""""""" */}
                                        </div>
                                    )}

                                    <div className="pm-modal-actions">
                                        <button className="pm-modal-save" onClick={() => setBulkStep(2)}
                                            disabled={bulkParsedProducts.length === 0}>
                                            Next: Upload Images
                                        </button>
                                        <button className="pm-modal-cancel" onClick={closeBulkUpload}>Cancel</button>
                                    </div>
                                </div>
                            )}

                            {/* Siia peb looma sektsiooni, mis laeks ülesse ZIP arhiive */}


                            {bulkStep === 2 && (
                                <div className="bulk-step-content">
                                    <p className="bulk-description">
                                        {bulkReferencedImages.size > 0
                                            ? `Your data file references ${bulkReferencedImages.size} image file(s). Upload a ZIP archive containing these images, or skip if they already exist on the server.`
                                            : "No images are referenced in your data file. You can skip this step."}
                                    </p>

                                    {bulkReferencedImages.size > 0 && (
                                        <div className="bulk-file-input">
                                            <label className="bulk-file-label">
                                                <span className="bulk-file-label-text">
                                                    {bulkImagesZip ? bulkImagesZip.name : "Choose ZIP file with images..."}
                                                </span>
                                                <input type="file" accept=".zip" onChange={handleBulkImagesZipSelect} className="bulk-file-hidden" />
                                                <span className="bulk-file-browse">Browse</span>
                                            </label>
                                        </div>
                                    )}

                                    {bulkReferencedImages.size > 0 && (
                                        <div className="bulk-image-list">
                                            <h3 className="bulk-image-list-title">Referenced images:</h3>
                                            <ul className="bulk-image-refs">
                                                {Array.from(bulkReferencedImages).map(img => (
                                                    <li key={img} className="bulk-image-ref">
                                                        <span className="bulk-image-name">{img}</span>
                                                        {bulkImagesZip ? (
                                                            <span className="bulk-image-status bulk-image-ok">Will be uploaded from ZIP</span>
                                                        ) : (
                                                            <span className="bulk-image-status bulk-image-warning">Must already exist on server</span>
                                                        )}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    <div className="pm-modal-actions">
                                        <button className="pm-modal-save" onClick={() => setBulkStep(3)}>
                                            {bulkReferencedImages.size === 0 || bulkImagesZip ? "Next: Review & Import" : "Skip & Continue"}
                                        </button>
                                        <button className="pm-modal-cancel" onClick={() => setBulkStep(1)}>Back</button>
                                    </div>
                                </div>
                            )}

                            {/* Siia peab hiljem looma importimise ankeedi */}



                            {bulkStep === 3 && (
                                <div className="bulk-step-content">
                                    {!bulkResult ? (
                                        <>
                                            <h3 className="bulk-review-title">Ready to Import</h3>
                                            <div className="bulk-summary">
                                                <div className="bulk-summary-item">
                                                    <span className="bulk-summary-label">Products to create:</span>
                                                    <span className="bulk-summary-value">{bulkParsedProducts.length}</span>
                                                </div>
                                                <div className="bulk-summary-item">
                                                    <span className="bulk-summary-label">Data file:</span>
                                                    <span className="bulk-summary-value">{bulkDataFile?.name}</span>
                                                </div>
                                                <div className="bulk-summary-item">
                                                    <span className="bulk-summary-label">Images ZIP:</span>
                                                    <span className="bulk-summary-value">{bulkImagesZip ? bulkImagesZip.name : "None (images must already exist on server)"}</span>
                                                </div>
                                                <div className="bulk-summary-item">
                                                    <span className="bulk-summary-label">Referenced images:</span>
                                                    <span className="bulk-summary-value">{bulkReferencedImages.size}</span>
                                                </div>
                                            </div>

                                            {bulkError && <div className="pm-modal-error"><p>{bulkError}</p></div>}

                                            <div className="pm-modal-actions">
                                                <button className="pm-modal-create-confirm" onClick={handleBulkImport} disabled={bulkIsProcessing}>
                                                    {bulkIsProcessing ? "Importing..." : "Import Products"}
                                                </button>
                                                <button className="pm-modal-cancel" onClick={() => setBulkStep(2)} disabled={bulkIsProcessing}>Back</button>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <h3 className="bulk-review-title">Import Complete</h3>
                                            <div className="bulk-summary">
                                                <div className="bulk-summary-item">
                                                    <span className="bulk-summary-label">Total processed:</span>
                                                    <span className="bulk-summary-value">{bulkResult.totalProcessed}</span>
                                                </div>
                                                <div className="bulk-summary-item">
                                                    <span className="bulk-summary-label">Successful:</span>
                                                    <span className="bulk-summary-value bulk-success-text">{bulkResult.successCount}</span>
                                                </div>
                                                {bulkResult.failCount > 0 && (
                                                    <div className="bulk-summary-item">
                                                        <span className="bulk-summary-label">Failed:</span>
                                                        <span className="bulk-summary-value bulk-failure-text">{bulkResult.failCount}</span>
                                                    </div>
                                                )}
                                                <div className="bulk-summary-item">
                                                    <span className="bulk-summary-label">Images uploaded:</span>
                                                    <span className="bulk-summary-value">{bulkResult.imagesUploaded}</span>
                                                </div>
                                            </div>

                                            {bulkResult.failCount > 0 && (
                                                <div className="bulk-results-detail">
                                                    <h3 className="bulk-results-detail-title">Failed items:</h3>
                                                    <ul className="bulk-results-list">
                                                        {bulkResult.results.filter(r => r.status === "error").map((r, i) => (
                                                            <li key={i} className="bulk-result-error-item">
                                                                Row {r.row}: <strong>{r.name}</strong> - {r.error}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}

                                            {bulkResult.successCount > 0 && bulkResult.failCount === 0 && (
                                                <div className="pm-modal-success"><p>All {bulkResult.successCount} products imported successfully!</p></div>
                                            )}

                                            <div className="pm-modal-actions">
                                                <button className="pm-modal-save" onClick={closeBulkUpload}>Done</button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Hiljem peab siia lisama modali ja süsteemi, mis looks eraldi katalooge */}
                {/* Sest hetkel on need koodi sisse kirjutatud */}
                {/* Andmebaasist saadetakse siia 10 esimest toodet */}


                {catalogManagerType && (
                    <CatalogManagerModal
                        title={catalogManagerType === "brands" ? "Manage Brands" : "Manage Categories"}
                        items={catalogManagerType === "brands" ? brands : categories}
                        onClose={() => setCatalogManagerType(null)}
                        onCreate={handleCatalogCreate}
                        onUpdate={handleCatalogUpdate}
                        onDelete={handleCatalogDelete}
                    />
                )}
            </div>
        </main>
    );
};

export default ProductManagementPage;































































//     </div>
//     <div className="pm-modal-row">
//         <div className="pm-modal-field">
//             <label htmlFor="edit-price">Price (cents)</label>
//             <input id="edit-price" type="number" value={editingProduct.priceCents}
//                 onChange={(e) => setEditingProduct({ ...editingProduct, priceCents: parseInt(e.target.value) || 0 })} disabled={isSaving} min={1} />
//         </div>
//         <div className="pm-modal-field">
//             <label htmlFor="edit-currency">Currency</label>
//             <input id="edit-currency" type="text" value={editingProduct.currency}
//                 onChange={(e) => setEditingProduct({ ...editingProduct, currency: e.target.value.toUpperCase() })} disabled={isSaving} maxLength={3} />
//         </div>
//         <div className="pm-modal-field">
//             <label htmlFor="edit-stock">Stock</label>
//             <input id="edit-stock" type="number" value={editingProduct.stock}
//                 onChange={(e) => setEditingProduct({ ...editingProduct, stock: parseInt(e.target.value) || 0 })} disabled={isSaving} min={0} />
//         </div>
//     </div>
//     <div className="pm-modal-field">
//         <label htmlFor="edit-description">Description</label>
//         <textarea id="edit-description" value={editingProduct.description}
//             onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })} disabled={isSaving} rows={4} />
//     </div>
// </div>
// <div className="pm-modal-actions">
//     <button className="pm-modal-save" onClick={handleEditSave} disabled={isSaving}>{isSaving ? "Saving..." : "Save Changes"}</button>
//     <button className="pm-modal-cancel" onClick={() => setEditingProduct(null)} disabled={isSaving}>Cancel</button>
// </div>