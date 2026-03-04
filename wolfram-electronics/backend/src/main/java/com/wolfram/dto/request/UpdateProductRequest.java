package com.wolfram.dto.request;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;

public record UpdateProductRequest(
    String sku,
    String name,
    String description,
    @Positive Integer priceCents,
    @Pattern(regexp = "^[A-Z]{3}$") String currency,
    @PositiveOrZero Integer stock,
    Long brandId,
    Long categoryId,
    Integer weightGrams,
    Integer lengthMm,
    Integer widthMm,
    Integer heightMm,
    List<ImagePatch> images,
    LaptopPatch laptop,
    MonitorPatch monitor,
    DesktopPatch desktop) {
      
  public record ImagePatch(
      String url,
      String alt,
      Integer sortOrder) {
  }

  public record LaptopPatch(
      @Positive Integer ramGb,
      @Positive Integer storageGb,
      Integer displayWidthMm,
      Integer displayHeightMm) {
  }

  public record MonitorPatch(
      @Positive Double sizeInches,
      @Positive Integer resolutionWidth,
      @Positive Integer resolutionHeight,
      @Positive Integer refreshRateHz,
      String panelType) {
  }

  public record DesktopPatch(
      String cpuModel,
      @Positive Integer ramGb,
      @Positive Integer storageGb,
      String gpuModel,
      @Positive Integer psuWattage,
      String formFactor) {
  }
}