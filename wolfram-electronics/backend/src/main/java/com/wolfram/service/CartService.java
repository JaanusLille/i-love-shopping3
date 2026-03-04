package com.wolfram.service;

import com.wolfram.dto.CartResponse;
import com.wolfram.dto.request.AddToCartRequest;
import com.wolfram.dto.request.UpdateCartItemRequest;

public interface CartService {
    
    CartResponse getCart(Long userId);

    CartResponse addItem(Long userId, AddToCartRequest request);

    CartResponse updateItem(Long userId, Long itemId, UpdateCartItemRequest request);


    CartResponse removeItem(Long userId, Long itemId);

    void clearCart(Long userId);
}

