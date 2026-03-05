package com.wolfram.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import com.wolfram.model.details.DesktopDetails;
import com.wolfram.model.details.LaptopDetails;
import com.wolfram.model.details.MonitorDetails;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

// Product entity
// Price is sztored in cents  (priceCents) because w we want to be precize (no kalkulations).
 
// NO DECIMAL POINT ERRORS WHENN COUNTING MONIES !!!
 
// Dimensions and weight are stored in metric (mm, g). Imperial values are derived via transient getters.
// Many products -> one brand/category (ManyToOne).
// One product -> many images (OneToMany).

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Merchant-defined code (specific to our glorious business)
    @Column(unique = true)
    private String sku;

    @Column(nullable = false)
    private String name;

    @Column(unique = true)
    private String slug;

    @Column(columnDefinition = "text")
    private String description;

    // Monetary amount in cents
    @Column(nullable = false)
    private Integer priceCents;

    @Column(nullable = false, length = 3)
    @Builder.Default
    private String currency = "EUR";

    // Stock quantity on hand
    @Column(nullable = false)
    @Builder.Default
    private Integer stock = 0;

    // Reserved stock (locked during checkout, released on payment failure/expiry)
    @Column(nullable = false)
    @Builder.Default
    private Integer reservedStock = 0;

    // Here we add entity ratings stuff:  
    @Column(nullable = false, columnDefinition = "DECIMAL(3,2) DEFAULT 0.0")
    @Builder.Default
    private Double averageRating = 0.0;

    // Nullable? I hove no idea
    @Column(nullable = false)
    @Builder.Default
    private Integer ratingCount = 0;

    // Many products can share one brand
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "brand_id")
    private Brand brand;

    // Many products can share one category
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    // One product -> many images
    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC")
    @Builder.Default
    private List<ProductImage> images = new ArrayList<>();

    //  Category-specific details 

    @OneToOne(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private LaptopDetails laptop;

    @OneToOne(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private MonitorDetails monitor;

    @OneToOne(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private DesktopDetails desktop;


    // Physical specifications (metric is canonical source of truth)
    private Integer weightGrams; 
    // 1250 -> 1.25 kg
    private Integer lengthMm;
    private Integer widthMm;
    private Integer heightMm;

    @CreationTimestamp
    @Column(nullable = false, updatable = false, columnDefinition = "timestamp with time zone default now()")
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false, columnDefinition = "timestamp with time zone default now()")
    private Instant updatedAt;

    @PrePersist
    private void generateSlug() {
        if (this.slug == null && this.name != null) {
            this.slug = toSlug(this.name);
        }
    }

    public static String toSlug(String text) {
        return text.toLowerCase()
                .replaceAll("[^a-z0-9\\s-]", "")
                .replaceAll("\\s+", "-")
                .replaceAll("-+", "-")
                .replaceAll("^-|-$", "");
    }

    //   (imperial) convenience getters 
    @Transient
    public BigDecimal getWeightLb() {
        if (weightGrams == null)
            return null;
        return BigDecimal.valueOf(weightGrams)
                .divide(BigDecimal.valueOf(453.59237), 2, RoundingMode.HALF_UP);
    }

    @Transient
    public BigDecimal getLengthInches() {
        return toInches(lengthMm);
    }

    @Transient
    public BigDecimal getWidthInches() {
        return toInches(widthMm);
    }

    @Transient
    public BigDecimal getHeightInches() {
        return toInches(heightMm);
    }

    private BigDecimal toInches(Integer mm) {
        if (mm == null)
            return null;
        return BigDecimal.valueOf(mm)
                .divide(BigDecimal.valueOf(25.4), 2, RoundingMode.HALF_UP);
    }

    //  Relation helpers (MUST KEEP ALL SIDE IN SINK) 
    public void addImage(ProductImage img) {
        if (img == null)
            return;
        images.add(img);
        img.setProduct(this);
    }

    public void removeImage(ProductImage img) {
        if (img == null)
            return;
        images.remove(img);
        img.setProduct(null);
    }

    public void setLaptop(LaptopDetails details) {
        this.laptop = details;
        if (details != null)
            details.setProduct(this);
    }

    public void setMonitor(MonitorDetails details) {
        this.monitor = details;
        if (details != null)
            details.setProduct(this);
    }

    public void setDesktop(DesktopDetails details) {
        this.desktop = details;
        if (details != null)
            details.setProduct(this);
    }
}