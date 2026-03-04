package com.wolfram.dto.detailsDto;

import com.wolfram.model.details.LaptopDetails;

public record LaptopDetailsDto(
    Integer ramGb,
    Integer storageGb,
    Integer displayWidthMm,
    Integer displayHeightMm) {
  public static LaptopDetailsDto from(LaptopDetails e) {
    return new LaptopDetailsDto(e.getRamGb(), e.getStorageGb(), e.getDisplayWidthMm(), e.getDisplayHeightMm());
  }
}
