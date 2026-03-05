package com.wolfram.controller;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.file.Path;

@RestController
public class StaticResourceController {

    private static final Logger logger = LoggerFactory.getLogger(StaticResourceController.class);

    @Value("${static.files.path:src/main/resources/static}")
    private String staticFilesPath;

    // Konstruktor kontrollib et kas kontroller loodakse
    // public StaticResourceController() {
    //     logger.info("=== StaticResourceController initialized ===");
    // }

    // Kontrollime et kas routimine töötab
    // @GetMapping("/static/test")
    // public ResponseEntity<String> test() {
    //     logger.info("=== Test endpoint called ===");
    //     return ResponseEntity.ok("Static resource controller is working!");
    // }

    @GetMapping("/static/**")
    public ResponseEntity<Resource> serveStaticFile(HttpServletRequest request) {
        try {
            // Saame teada täieliku request path-i
            String requestPath = request.getRequestURI();
            String contextPath = request.getContextPath();
            // String servletPath = request.getServletPath();
            // String pathInfo = request.getPathInfo();
            
            // logger.info("=== StaticResourceController Debug ===");
            // logger.info("Request URI: {}", requestPath);
            // logger.info("Context Path: '{}'", contextPath);
            // logger.info("Servlet Path: '{}'", servletPath);
            // logger.info("Path Info: '{}'", pathInfo);
            // logger.info("Full URL: {}", request.getRequestURL());
            
            // 
            if (!contextPath.isEmpty() && requestPath.startsWith(contextPath)) {
                requestPath = requestPath.substring(contextPath.length());
                // logger.info("After removing context path: {}", requestPath);
            }
            
            // Remove /static prefix to get the file path
            String filePath;
            if (requestPath.startsWith("/static/")) {
                filePath = requestPath.substring("/static/".length());
            } else if (requestPath.equals("/static")) {
                filePath = "";
            } else {
                filePath = requestPath;
            }
            
            // logger.info("Extracted file path: '{}'", filePath);

            // logger.info("Looking for resource at classpath: {}", resourcePath);
            
            Path baseDir = Path.of(staticFilesPath).normalize().toAbsolutePath();
            Path file = baseDir.resolve(filePath).normalize();

            if (!file.startsWith(baseDir)) {
                logger.warn("Path traversal attempt blocked: {}", filePath);
                return ResponseEntity.notFound().build();
            }

            Resource resource = new FileSystemResource(file);

            // logger.info("Resource exists: {}", resource.exists());
            // logger.info("Resource is readable: {}", resource.isReadable());
            // if (resource.exists()) {
            //     logger.info("Resource URL: {}", resource.getURL());
            // }

            if (!resource.exists() || !resource.isReadable()) {
                logger.warn("Resource not found or not readable: {}", file);
                return ResponseEntity.notFound().build();
            }
            
            //   content type
            String contentType = determineContentType(filePath);
            // logger.info("Content type: {}", contentType);
            // logger.info("=== !!!!!!! End Debug !!!!!!!!!! ===");
            // logger.info("ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕ");
            
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .header(HttpHeaders.CACHE_CONTROL, "public, max-age=3600")
                    .body(resource);
        } catch (Exception e) {
            logger.error("Error serving static file", e);
            return ResponseEntity.notFound().build();
        }
    }
    
    private String determineContentType(String filePath) {
        if (filePath.endsWith(".png")) {
            return "image/png";
        } else if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) {
            return "image/jpeg";
        } else if (filePath.endsWith(".gif")) {
            return "image/gif";
        } else if (filePath.endsWith(".svg")) {
            return "image/svg+xml";
        }
        return "application/octet-stream";
    }
}

