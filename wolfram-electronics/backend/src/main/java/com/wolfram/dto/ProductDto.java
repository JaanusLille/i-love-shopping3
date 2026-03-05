package com.wolfram.dto;

import com.wolfram.dto.detailsDto.DesktopDetailsDto;
import com.wolfram.dto.detailsDto.LaptopDetailsDto;
import com.wolfram.dto.detailsDto.MonitorDetailsDto;
import com.wolfram.model.Product;

import java.math.BigDecimal;
import java.util.List;

public record ProductDto(
    Long id,
    String sku,
    String name,
    String slug,
    String description,
    Integer priceCents,
    String currency,
    Integer stock,
    Integer reservedStock,
    Long brandId,
    String brandName,
    Long categoryId,
    String categoryName,
    List<ProductImageDto> images,
    Integer weightGrams,
    Integer lengthMm,
    Integer widthMm,
    Integer heightMm,
    BigDecimal weightLb,
    BigDecimal lengthInches,
    BigDecimal widthInches,
    BigDecimal heightInches,
    Double averageRating,
    Integer ratingCount,
    LaptopDetailsDto laptop,
    MonitorDetailsDto monitor,
    DesktopDetailsDto desktop

) {
  public static ProductDto from(Product p) {
    return new ProductDto(
        p.getId(), p.getSku(), p.getName(), p.getSlug(), p.getDescription(),
        p.getPriceCents(), p.getCurrency(), p.getStock(),
        p.getReservedStock() != null ? p.getReservedStock() : 0,
        p.getBrand() == null ? null : p.getBrand().getId(),
        p.getBrand() == null ? null : p.getBrand().getName(),
        p.getCategory() == null ? null : p.getCategory().getId(),
        p.getCategory() == null ? null : p.getCategory().getName(),
        p.getImages() == null ? List.of() : p.getImages().stream().map(ProductImageDto::from).toList(),
        p.getWeightGrams(), p.getLengthMm(), p.getWidthMm(), p.getHeightMm(),
        p.getWeightLb(), p.getLengthInches(), p.getWidthInches(), p.getHeightInches(),
        p.getAverageRating(), p.getRatingCount(),
        p.getLaptop() == null ? null : LaptopDetailsDto.from(p.getLaptop()),
        p.getMonitor() == null ? null : MonitorDetailsDto.from(p.getMonitor()),
        p.getDesktop() == null ? null : DesktopDetailsDto.from(p.getDesktop()));
  }

  // Summmmmmmmary mapppppppper: loads images via EntityGraph to avoid LazyInitialization
  // when open-in-view=false
  public static ProductDto fromSummary(Product p) {
    return new ProductDto(
        p.getId(), p.getSku(), p.getName(), p.getSlug(), p.getDescription(),
        p.getPriceCents(), p.getCurrency(), p.getStock(),
        p.getReservedStock() != null ? p.getReservedStock() : 0,
        p.getBrand() == null ? null : p.getBrand().getId(),
        p.getBrand() == null ? null : p.getBrand().getName(),
        p.getCategory() == null ? null : p.getCategory().getId(),
        p.getCategory() == null ? null : p.getCategory().getName(),
        p.getImages() == null ? List.of() : p.getImages().stream().map(ProductImageDto::from).toList(),
        p.getWeightGrams(), p.getLengthMm(), p.getWidthMm(), p.getHeightMm(),
        null, null, null, null,
        p.getAverageRating(), p.getRatingCount(),
        p.getLaptop() == null ? null : LaptopDetailsDto.from(p.getLaptop()),
        p.getMonitor() == null ? null : MonitorDetailsDto.from(p.getMonitor()),
        p.getDesktop() == null ? null : DesktopDetailsDto.from(p.getDesktop()));
  }
}




// lazylaoding 