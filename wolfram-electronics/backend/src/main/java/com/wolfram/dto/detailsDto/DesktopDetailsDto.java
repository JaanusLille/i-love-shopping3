package com.wolfram.dto.detailsDto;

import com.wolfram.model.details.DesktopDetails;

public record DesktopDetailsDto(
  String cpuModel,
  Integer ramGb,
  Integer storageGb,
  String gpuModel,
  Integer psuWattage,
  String formFactor
) {
  public static DesktopDetailsDto from(DesktopDetails e) {
    return new DesktopDetailsDto(
      e.getCpuModel(),
      e.getRamGb(),
      e.getStorageGb(),
      e.getGpuModel(),
      e.getPsuWattage(),
      e.getFormFactor()
    );
  }
}
