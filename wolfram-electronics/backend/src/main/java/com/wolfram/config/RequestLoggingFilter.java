package com.wolfram.config;

import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.FilterConfig;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
@Order(1)
public class RequestLoggingFilter implements Filter {

    private static final Logger logger = LoggerFactory.getLogger(RequestLoggingFilter.class);

    // fixxed nginx.conf to exclude /api paths from the static assets regex pattern.

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        HttpServletRequest httpRequest = (HttpServletRequest) request;
        // String requestURI = httpRequest.getRequestURI();
        
        // logger.info("=== RequestLoggingFilter - ALL REQUESTS ===");
        // logger.info("Request URI: {}", requestURI);
        // logger.info("Request Method: {}", httpRequest.getMethod());
        // logger.info("Context Path: '{}'", httpRequest.getContextPath());
        // logger.info("Servlet Path: '{}'", httpRequest.getServletPath());
        // logger.info("Path Info: '{}'", httpRequest.getPathInfo());
        // logger.info("Query String: '{}'", httpRequest.getQueryString());
        // logger.info("=== End RequestLoggingFilter ===");
        
        chain.doFilter(request, response);
    }
}

