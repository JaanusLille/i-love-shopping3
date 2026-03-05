package com.wolfram.controller;

import com.wolfram.dto.UserDto;
import com.wolfram.dto.request.CreateCustomerRequest;
import com.wolfram.dto.request.UpdateCustomerRequest;
import com.wolfram.service.CustomerManagementService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;


@RestController
@RequestMapping("/admin/customers")
public class CustomerManagementController {

    private final CustomerManagementService customerManagementService;

    public CustomerManagementController(CustomerManagementService customerManagementService) {
        this.customerManagementService = customerManagementService;
    }


    // UUe kliendi konto loomine
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserDto createCustomer(
            Authentication authentication,
            @Valid @RequestBody CreateCustomerRequest request) {
        Long staffUserId = (Long) authentication.getPrincipal();
        return customerManagementService.createCustomer(staffUserId, request);
    }


    // Kõikide klientide nimekija tootmine
    @GetMapping
    public List<UserDto> listCustomers(Authentication authentication) {
        Long staffUserId = (Long) authentication.getPrincipal();
        return customerManagementService.listCustomers(staffUserId);
    }


    // Ühe kliendi andmete hankimine
    @GetMapping("/{customerId}")
    public UserDto getCustomer(Authentication authentication, @PathVariable Long customerId) {
        Long staffUserId = (Long) authentication.getPrincipal();
        return customerManagementService.getCustomer(staffUserId, customerId);
    }



    // Kliendi andmete uuendamine
    @PutMapping("/{customerId}")
    public UserDto updateCustomer(
            Authentication authentication,
            @PathVariable Long customerId,
            @Valid @RequestBody UpdateCustomerRequest request) {
        Long staffUserId = (Long) authentication.getPrincipal();
        return customerManagementService.updateCustomer(staffUserId, customerId, request);
    }



    // Kliendi konto kustutamine
    @DeleteMapping("/{customerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCustomer(Authentication authentication, @PathVariable Long customerId) {
        Long staffUserId = (Long) authentication.getPrincipal();
        customerManagementService.deleteCustomer(staffUserId, customerId);
    }
}
