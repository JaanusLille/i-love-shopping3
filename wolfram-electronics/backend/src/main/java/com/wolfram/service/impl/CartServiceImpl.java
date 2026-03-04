package com.wolfram.service.impl;

import com.wolfram.dto.CartResponse;
import com.wolfram.dto.request.AddToCartRequest;
import com.wolfram.dto.request.UpdateCartItemRequest;
import com.wolfram.model.Cart;
import com.wolfram.model.CartItem;
import com.wolfram.model.Product;
import com.wolfram.model.User;
import com.wolfram.repository.CartItemRepository;
import com.wolfram.repository.CartRepository;
import com.wolfram.repository.ProductRepository;
import com.wolfram.repository.UserRepository;
import com.wolfram.service.CartService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.hibernate.Hibernate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class CartServiceImpl implements CartService {

    private static final Logger logger = LoggerFactory.getLogger(CartServiceImpl.class);

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;


    public CartServiceImpl(
            CartRepository cartRepository,
            CartItemRepository cartItemRepository,
            ProductRepository productRepository,
            UserRepository userRepository) {
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
    }

    private Cart getOrCreateCart(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found" ));

        return cartRepository.findByUser(user)
            .orElseGet(() -> {
                Cart newCart = Cart.builder().user(user).build();
                return cartRepository.save(newCart);
            });
    }

    @Override
    public CartResponse getCart(Long userId) {
        Cart cart = cartRepository.findByUserIdWithItems(userId)
            .orElseGet(() -> getOrCreateCart(userId));
        
        // Force initialization of product pictures
        if (cart.getItems() != null) {
            cart.getItems().forEach(item -> {
                if (item.getProduct() != null && item.getProduct().getImages() != null) {
                    Hibernate.initialize(item.getProduct().getImages());
                }
            });
        }
        
        return CartResponse.from(cart);
    }

    @Override
    public CartResponse addItem(Long userId, AddToCartRequest request) {
        // Cart cart = getOrCreateCart(user.ID);
        Cart cart = getOrCreateCart(userId);
        
        Product product = productRepository.findById(request.productId()).orElseThrow(() -> new ResponseStatusException( HttpStatus.NOT_FOUND, "Product not found" ));

        // Check if item already exists in cart
        CartItem existingItem = cartItemRepository.findByCartAndProduct(cart, product).orElse(null);

        if (existingItem != null) {

            // Update number
            int newQuantity = existingItem.getQuantity() + request.quantity();
            // if (newQuantity >= product.getNumber()) {

            if (newQuantity > product.getStock()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot add more items. Only " + product.getStock() + " available in stock" );
            }
            // existingItem.setNumber(newQuantity);
            existingItem.setQuantity(newQuantity);
            cartItemRepository.save(existingItem);
        } else {
            // Check stock before adding
            if (request.quantity() > product.getStock()) {
                throw new ResponseStatusException( HttpStatus.BAD_REQUEST, "Cannot add more items. Only " + product.getStock() + " available in stock" );
            }

            // Create new cart item
            CartItem newItem = CartItem.builder()
                .cart(cart)
                .product(product)
                // .quantity(quantity())
                .quantity(request.quantity())
                .build();
            cartItemRepository.save(newItem);
            cart.addItem(newItem);
        }

        // cartRepository.save(getCart(userId));
        cartRepository.save(cart);
        return getCart(userId);
    }

    @Override
    public CartResponse updateItem(Long userId, Long itemId, UpdateCartItemRequest request) {
        // Cart cart = getCart(userId);
        // Cart cart = createCart(userId);
        Cart cart = getOrCreateCart(userId);
        
        CartItem item = cartItemRepository.findById(itemId)
            .orElseThrow(() -> new ResponseStatusException( HttpStatus.NOT_FOUND, "Cart item not found" ));

        // Verify item belongs to users cart
        if (!item.getCart().getId().equals(cart.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cart item does not belong to your cart" );
        }

        // Check stock
        if (request.quantity() > item.getProduct().getStock()) {
            throw new ResponseStatusException( HttpStatus.BAD_REQUEST, "Cannot update quantity. Only " + item.getProduct().getStock() + " available in stock" );
        }

        item.setQuantity(request.quantity());
        cartItemRepository.save(item);

        return getCart(userId);
    }

    @Override
    public CartResponse removeItem(Long userId, Long itemId) {
        Cart cart = getOrCreateCart(userId);
        
        CartItem item = cartItemRepository.findById(itemId)
            .orElseThrow(() -> new ResponseStatusException( HttpStatus.NOT_FOUND, "Cart item not found" ));

        // Verify item belongs to users cart
        if (!item.getCart().getId().equals(cart.getId())) {
            throw new ResponseStatusException( HttpStatus.FORBIDDEN, "Cart item does not belong to your cart" );
        }

        cartItemRepository.delete(item);
        cart.removeItem(item);

        return getCart(userId);
    }

    @Override
    public void clearCart(Long userId) {
        Cart cart = getOrCreateCart(userId);
        cartItemRepository.deleteByCart(cart);
        cart.getItems().clear();
        cartRepository.save(cart);
    }
}



    // Rohkem abimeetodeid ei ole vaja

    // public void clearCart(Long userId) {
    //     Cart cart = getCart(userId);
    //     cartItemRepository.deleteCart(cart);
    //     cart.clear();
    //     cartRepository.save(cart);
    // }