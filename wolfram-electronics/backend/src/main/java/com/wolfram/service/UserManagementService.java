package com.wolfram.service;

import com.wolfram.dto.UserDto;
import com.wolfram.dto.request.CreateUserRequest;
import com.wolfram.dto.request.UpdateUserRequest;

import java.util.List;


public interface UserManagementService {
    UserDto createUser(Long adminUserId, CreateUserRequest request);
    List<UserDto> listUsers(Long adminUserId);
    UserDto getUser(Long adminUserId, Long userId);
    UserDto updateUser(Long adminUserId, Long userId, UpdateUserRequest request);
    void deleteUser(Long adminUserId, Long userId);
}
