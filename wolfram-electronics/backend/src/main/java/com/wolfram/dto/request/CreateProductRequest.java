package com.wolfram.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;


public record CreateProductRequest(
    @Size(max = 64) String sku,
    @NotBlank String name,
    @Size(max = 20000) String description,
    @NotNull @Positive Integer priceCents,
    @Pattern(regexp = "^[A-Z]{3}$") String currency,
    @PositiveOrZero Integer stock,
    Long brandId,
    Long categoryId,
    Integer weightGrams,
    Integer lengthMm,
    Integer widthMm,
    Integer heightMm,
    List<CreateImage> images,
    @Valid Laptop laptop,
    @Valid Monitor monitor,
    @Valid Desktop desktop) {

  public record CreateImage(
      @NotBlank String url,
      String alt,
      Integer sortOrder) {
  }

  public record Laptop(
      @NotNull @Positive Integer ramGb,
      @NotNull @Positive Integer storageGb,
      Integer displayWidthMm,
      Integer displayHeightMm) {
  }

  public record Monitor(
      @Positive Double sizeInches,
      @NotNull @Positive Integer resolutionWidth,
      @NotNull @Positive Integer resolutionHeight,
      @Positive Integer refreshRateHz,
      String panelType) {
  }

  public record Desktop(
      @NotBlank String cpuModel,
      @NotNull @Positive Integer ramGb,
      @NotNull @Positive Integer storageGb,
      String gpuModel,
      @Positive Integer psuWattage,
      String formFactor) {
  }
}