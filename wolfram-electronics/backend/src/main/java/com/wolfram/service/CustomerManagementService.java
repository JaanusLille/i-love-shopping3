package com.wolfram.service;

import com.wolfram.dto.UserDto;
import com.wolfram.dto.request.CreateCustomerRequest;
import com.wolfram.dto.request.UpdateCustomerRequest;

import java.util.List;


public interface CustomerManagementService {
    UserDto createCustomer(Long staffUserId, CreateCustomerRequest request);
    List<UserDto> listCustomers(Long staffUserId);
    UserDto getCustomer(Long staffUserId, Long customerId);
    UserDto updateCustomer(Long staffUserId, Long customerId, UpdateCustomerRequest request);
    void deleteCustomer(Long staffUserId, Long customerId);
}
