package com.wolfram.dto;

import java.util.List;

public record FacetsResponse(
        List<FacetValue> brands,
        List<FacetValue> categories,
        Integer minPriceCents,
        Integer maxPriceCents) {
}
