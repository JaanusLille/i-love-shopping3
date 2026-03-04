package com.wolfram.dto;

import com.wolfram.model.CartItem;

public record CartItemDto(
    Long id,
    Long productId,
    String productName,
    Integer priceCents,
    String currency,
    String imageUrl,
    String imageAlt,
    Integer quantity,
    Integer stock
) {
    public static CartItemDto from(CartItem item) {
        var product = item.getProduct();
        var firstImage = product.getImages() != null && !product.getImages().isEmpty() 
            ? product.getImages().get(0) 
            : null;
        
        return new CartItemDto(
            item.getId(),
            product.getId(),
            product.getName(),
            product.getPriceCents(),
            product.getCurrency(),
            firstImage != null ? firstImage.getUrl() : null,
            firstImage != null ? firstImage.getAlt() : product.getName(),
            item.getQuantity(),
            product.getStock()
        );
    }
}

