package com.wolfram.model;

import jakarta.persistence.*;
import lombok.*;



// Image attached to a product.
// Stored as URL with optional alt text.
// sortOrder controls display order in galleries.

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductImage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(nullable = false, columnDefinition = "text")
    private String url;

    private String alt;

    @Column(nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;
}
