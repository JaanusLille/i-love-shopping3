package com.wolfram.controller;

import com.wolfram.dto.UserDto;
import com.wolfram.dto.request.CreateUserRequest;
import com.wolfram.dto.request.UpdateUserRequest;
import com.wolfram.service.UserManagementService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;


@RestController
@RequestMapping("/admin/users")
public class UserManagementController {

    private final UserManagementService userManagementService;

    public UserManagementController(UserManagementService userManagementService) {
        this.userManagementService = userManagementService;
    }

    // Uus kasutaja
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserDto createUser(
            Authentication authentication,
            @Valid @RequestBody CreateUserRequest request) {
        Long adminUserId = (Long) authentication.getPrincipal();
        return userManagementService.createUser(adminUserId, request);
    }

    // Kõik kasutajad
    @GetMapping
    public List<UserDto> listUsers(Authentication authentication) {
        Long adminUserId = (Long) authentication.getPrincipal();
        return userManagementService.listUsers(adminUserId);
    }

    // Kasutaja info
    @GetMapping("/{userId}")
    public UserDto getUser(Authentication authentication, @PathVariable Long userId) {
        Long adminUserId = (Long) authentication.getPrincipal();
        return userManagementService.getUser(adminUserId, userId);
    }

    // Kasutaja info uuendamine
    @PutMapping("/{userId}")
    public UserDto updateUser(
            Authentication authentication,
            @PathVariable Long userId,
            @Valid @RequestBody UpdateUserRequest request) {
        Long adminUserId = (Long) authentication.getPrincipal();
        return userManagementService.updateUser(adminUserId, userId, request);
    }

    // Kasutaja kustutamine
    @DeleteMapping("/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteUser(Authentication authentication, @PathVariable Long userId) {
        Long adminUserId = (Long) authentication.getPrincipal();
        userManagementService.deleteUser(adminUserId, userId);
    }
}
