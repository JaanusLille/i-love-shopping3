package com.wolfram.dto.response;

import java.util.List;

public record ReserveResponse(
    Long orderId,
    List<UnavailableItemResponse> unavailableItems
) {}
