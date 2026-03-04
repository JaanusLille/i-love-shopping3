package com.wolfram.dto.detailsDto;


import com.wolfram.model.details.MonitorDetails;

public record MonitorDetailsDto(
  Double sizeInches,
  Integer resolutionWidth,
  Integer resolutionHeight,
  Integer refreshRateHz,
  String panelType
) {
  public static MonitorDetailsDto from(MonitorDetails e) {
    return new MonitorDetailsDto(
      e.getSizeInches(),
      e.getResolutionWidth(),
      e.getResolutionHeight(),
      e.getRefreshRateHz(),
      e.getPanelType()
    );
  }
}
