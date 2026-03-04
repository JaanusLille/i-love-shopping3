package com.wolfram.dto;

import com.wolfram.model.Cart;

import java.util.List;

public record CartResponse(Long id, List<CartItemDto> items) {
    public static CartResponse from(Cart cart) {
        var items = cart.getItems() != null
            ? cart.getItems().stream().map(CartItemDto::from).toList()
            : List.<CartItemDto>of();
        
        return new CartResponse(cart.getId(), items);
    }
}

