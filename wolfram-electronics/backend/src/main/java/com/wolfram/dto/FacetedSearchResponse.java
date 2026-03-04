package com.wolfram.dto;

import org.springframework.data.domain.Page;

public record FacetedSearchResponse(
                    Page<ProductDto> products,

                    FacetsResponse facets) {
}




// products = Paginated Products matching the filters
// facets = the available facets with counts

// Allows the user to use the search funcionality with filters