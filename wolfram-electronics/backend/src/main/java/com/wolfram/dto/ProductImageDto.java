package com.wolfram.dto;

import com.wolfram.model.ProductImage;

public record ProductImageDto(
        String url,
        String alt,
        Integer sortOrder) {
    public static ProductImageDto from(ProductImage e) {
        return new ProductImageDto(e.getUrl(), e.getAlt(), e.getSortOrder());
    }
}
