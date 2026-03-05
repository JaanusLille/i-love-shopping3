package com.wolfram.dto;

import com.wolfram.model.Product;
import com.wolfram.model.ProductImage;

public record ProductSuggestionDto(
        Long id,
        String name,
        String slug,
        String brandName,
        String categoryName,
        Integer priceCents,
        String currency,
        String imageUrl) {

    public static ProductSuggestionDto from(Product p) {
        String firstImageUrl = null;
        if (p.getImages() != null && !p.getImages().isEmpty()) {
            firstImageUrl = p.getImages().stream()
                    .sorted((a, b) -> Integer.compare(
                            a.getSortOrder() != null ? a.getSortOrder() : 0,
                            b.getSortOrder() != null ? b.getSortOrder() : 0))
                    .map(ProductImage::getUrl)
                    .findFirst()
                    .orElse(null);
        }

        return new ProductSuggestionDto(
                p.getId(),
                p.getName(),
                p.getSlug(),
                p.getBrand() != null ? p.getBrand().getName() : null,
                p.getCategory() != null ? p.getCategory().getName() : null,
                p.getPriceCents(),
                p.getCurrency(),
                firstImageUrl);
    }
}
