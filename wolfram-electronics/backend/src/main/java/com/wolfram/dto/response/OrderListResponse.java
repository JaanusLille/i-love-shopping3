package com.wolfram.dto.response;

import org.springframework.data.domain.Page;

import java.util.List;

public record OrderListResponse(
    // List<OrderListObject> orders,
        List<OrderListItemDto> orders,
        int totalPages,
        long totalElements,
        int currentPage,
        int pageSize
) {
    public static OrderListResponse from(Page<OrderListItemDto> page) {
        return new OrderListResponse(
                page.getContent(),
                page.getTotalPages(),
                page.getTotalElements(),
                page.getNumber(),
                page.getSize()
        );
    }
}
