import React, { useEffect, useState } from "react";
import "./FacetFilter.css";
// import "./styles/FacetFilter.css";

export interface FacetValue {
    value: string;
    slug: string;
    count: number;
}

export interface Facets {
    brands: FacetValue[];
    categories: FacetValue[];
    minPriceCents: number | null;
    maxPriceCents: number | null;
}

export interface FacetFilters {
    brands: string[];
    categories: string[];
    minPriceCents: number | null;
    maxPriceCents: number | null;
}
interface FacetFilterProps {
    facets: Facets;
    filters: FacetFilters;
    // onFiltersChange: (filters: Facets) => void;
    onFiltersChange: (filters: FacetFilters) => void;
}




// formatPrice shows proper price display. Customers need to see prices in euros. Entity uses cents because we dont want any stupid problems with decimal places
const formatPrice = (cents: number | null, currency: string = "EUR"): string => {
    if (cents === null) return "";
    return `${(cents / 100).toFixed(2)} ${currency}`;
};



// FacetFilter will render a sidebar filter panel for helping product search results.  Will display price range, brand checkboxes, category checkboxes, etc
// Uses pending state so filters are only applied when the user clicks "Search", avoiding excessive API calls while typing.
const FacetFilter: React.FC<FacetFilterProps> = ({
    facets,
    filters,
    onFiltersChange,
}) => {
    // Pending filters: local state for what the user is selecting. Only applied to search when "Search" is clicked.
    const [pendingFilters, setPendingFilters] = useState<FacetFilters>(filters);

    // Sync pending state when parent filters change (e.g. after Clear All or initial load)
    useEffect(() => {
        setPendingFilters(filters);
    }, [filters]);

    // handleBrandToggle will activate a brand filter, or turn off. Updates pending state only.
    const handleBrandToggle = (slug: string) => {
        const newBrands = pendingFilters.brands.includes(slug)
            ? pendingFilters.brands.filter((b) => b !== slug)
            : [...pendingFilters.brands, slug];
        setPendingFilters({ ...pendingFilters, brands: newBrands });
    };

    // handleCategoryToggle will administrate a category filter in the faceted search functionality.
    const handleCategoryToggle = (slug: string) => {
        const newCategories = pendingFilters.categories.includes(slug)
            ? pendingFilters.categories.filter((c) => c !== slug)
            : [...pendingFilters.categories, slug];
        setPendingFilters({ ...pendingFilters, categories: newCategories });
    };

    // handleMinPriceChange will handle the minimum price input field. Updates pending state only.
    const handleMinPriceChange = (value: string) => {
        const parsed = value === "" ? NaN : parseFloat(value);
        const cents = (value === "" || isNaN(parsed)) ? null : Math.round(parsed * 100);
        setPendingFilters({ ...pendingFilters, minPriceCents: cents });
    };

    // handleMaxPriceChange will handle the maximum price input field.
    const handleMaxPriceChange = (value: string) => {
        const parsed = value === "" ? NaN : parseFloat(value);
        const cents = (value === "" || isNaN(parsed)) ? null : Math.round(parsed * 100);
        setPendingFilters({ ...pendingFilters, maxPriceCents: cents });
    };

    // applyFilters sends pending filters to parent; triggers the actual search.
    const applyFilters = () => {
        onFiltersChange(pendingFilters);
    };

    // clearFilters will reset all active filters to default empty state.
    const clearFilters = () => {
        const empty: FacetFilters = {
            brands: [],
            categories: [],
            minPriceCents: null,
            maxPriceCents: null,
        };
        setPendingFilters(empty);
        onFiltersChange(empty);
    };

    const hasActiveFilters =
        pendingFilters.brands.length > 0 ||
        pendingFilters.categories.length > 0 ||
        pendingFilters.minPriceCents !== null ||
        pendingFilters.maxPriceCents !== null;
    // 
    const minPriceEur = facets.minPriceCents ? facets.minPriceCents / 100 : 0;
    const maxPriceEur = facets.maxPriceCents ? facets.maxPriceCents / 100 : 10000;
    const currentMinEur = pendingFilters.minPriceCents !== null ? pendingFilters.minPriceCents / 100 : "";
    const currentMaxEur = pendingFilters.maxPriceCents !== null ? pendingFilters.maxPriceCents / 100 : "";




    return (
        <aside className="facet-filter">
            <div className="facet-filter-header">
                <h2>Refine Results</h2>
            </div>
            <div className="facet-filter-header">
                <div className="facet-filter-actions">
                    <button
                        type="button"
                        onClick={applyFilters}
                        className="apply-filters-button"
                    >
                        Search
                    </button>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="clear-filters-button"
                        >
                            Clear All
                        </button>
                    )}
                </div>
            </div>

            {/* Hinnavahemik */}
            <div className="facet-section">
                <h3 className="facet-section-title">Price Range</h3>
                <div className="price-range-inputs">
                    <div className="price-input-group">
                        <label htmlFor="min-price">Min Price (EUR)</label>
                        <input
                            id="min-price"
                            type="number"
                            min={minPriceEur}
                            max={maxPriceEur}
                            step="0.01"
                            value={currentMinEur}
                            onChange={(e) => handleMinPriceChange(e.target.value)}
                            placeholder={minPriceEur.toString()}
                        />
                    </div>
                    <div className="price-input-group">
                        <label htmlFor="max-price">Max Price (EUR)</label>
                        <input
                            id="max-price"
                            type="number"
                            min={minPriceEur}
                            max={maxPriceEur}
                            step="0.01"
                            value={currentMaxEur}
                            onChange={(e) => handleMaxPriceChange(e.target.value)}
                            placeholder={maxPriceEur.toString()}
                        />
                    </div>
                </div>
                {facets.minPriceCents !== null && facets.maxPriceCents !== null && (
                    <div className="price-range-info">
                        Range: {formatPrice(facets.minPriceCents)} - {formatPrice(facets.maxPriceCents)}
                    </div>
                )}




            </div>

            {/* Brändid */}
            {facets.brands.length > 0 && (
                <div className="facet-section">
                    <h3 className="facet-section-title">Brands</h3>
                    <div className="facet-checkbox-list">
                        {facets.brands.map((brand) => (
                            <label key={brand.slug} className="facet-checkbox-item">
                                <input
                                    type="checkbox"
                                    checked={pendingFilters.brands.includes(brand.slug)}
                                    onChange={() => handleBrandToggle(brand.slug)}
                                />
                                <span className="facet-label-text">
                                    {brand.value} <span className="facet-count">({brand.count})</span>
                                </span>
                            </label>
                        ))}
                    </div>
                </div>
            )}

            {/* Kategooriad */}
            {facets.categories.length > 0 && (
                <div className="facet-section">
                    <h3 className="facet-section-title">Categories</h3>
                    <div className="facet-checkbox-list">
                        {facets.categories.map((category) => (
                            <label key={category.slug} className="facet-checkbox-item">
                                <input
                                    type="checkbox"
                                    checked={pendingFilters.categories.includes(category.slug)}
                                    onChange={() => handleCategoryToggle(category.slug)}
                                />
                                <span className="facet-label-text">
                                    {category.value} <span className="facet-count">({category.count})</span>
                                </span>
                            </label>
                        ))}
                    </div>
                </div>
            )}
        </aside>
    );
};

export default FacetFilter;


// DTO-d on lisatud
// service uuendatud
// kontroller kontrollitud
// 
// 
// 