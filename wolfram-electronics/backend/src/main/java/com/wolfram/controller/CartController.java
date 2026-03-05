package com.wolfram.controller;

import com.wolfram.dto.CartResponse;
import com.wolfram.dto.request.AddToCartRequest;
import com.wolfram.dto.request.UpdateCartItemRequest;
import com.wolfram.service.CartService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/cart")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping
    public CartResponse getCart(Authentication authentication) {
        Long userId = (Long) authentication.getPrincipal();
        return cartService.getCart(userId);
    }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    public CartResponse addItem(
            Authentication authentication,
            @Valid @RequestBody AddToCartRequest request) {
        if (authentication == null) {
            throw new org.springframework.security.authentication.AuthenticationCredentialsNotFoundException("Authentication required");
        }
        Long userId = (Long) authentication.getPrincipal();
        // org.slf4j.LoggerFactory.getLogger(CartController.class).debug("Toode lisatud ostukorvi.  UserId: {}, ProductId: {}, Quantity: {}", userId, request.productId(), request.quantity());
        return cartService.addItem(userId, request);
    }

    @PutMapping("/items/{itemId}")
    public CartResponse updateItem(
            Authentication authentication,
            @PathVariable Long itemId,
            @Valid @RequestBody UpdateCartItemRequest request) {
        Long userId = (Long) authentication.getPrincipal();
        // return cartService.addItem(userId, itemId, request);
        // return cartService.updateItem(requestObject);
        // return cartService.updateItem(userId, requestObject);
        return cartService.updateItem(userId, itemId, request);
    }

    @DeleteMapping("/items/{itemId}")
    public CartResponse removeItem(
            Authentication authentication,
            @PathVariable Long itemId) {
        Long userId = (Long) authentication.getPrincipal();
        return cartService.removeItem(userId, itemId);
    }


    
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void clearCart(Authentication authentication) {
        Long userId = (Long) authentication.getPrincipal();
        cartService.clearCart(userId);
    }
}

