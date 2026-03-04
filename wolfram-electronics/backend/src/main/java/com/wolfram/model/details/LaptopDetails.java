package com.wolfram.model.details;

import jakarta.persistence.*;
import lombok.*;


import com.wolfram.model.Product;


// Category-specific details for laptops.
// Shared primary key with Product (product_id = id).

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LaptopDetails {
    @Id
    @Column(name = "product_id")
    private Long id; 
    // shared PK

    @OneToOne
    @MapsId
    @JoinColumn(name = "product_id")
    private Product product;

    @Column(nullable = false)
    private Integer ramGb;

    @Column(nullable = false)
    private Integer storageGb;

    private Integer displayWidthMm; 
    // mm
    private Integer displayHeightMm; 
    // mm
}
