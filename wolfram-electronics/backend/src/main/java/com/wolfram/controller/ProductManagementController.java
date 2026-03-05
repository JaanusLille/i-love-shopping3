package com.wolfram.controller;

import com.wolfram.dto.ProductDto;
import com.wolfram.dto.request.CreateProductRequest;
import com.wolfram.dto.request.UpdateProductRequest;
import com.wolfram.model.Brand;
import com.wolfram.model.Category;
import com.wolfram.model.User;
import com.wolfram.repository.BrandRepository;
import com.wolfram.repository.CategoryRepository;
import com.wolfram.repository.ProductImageRepository;
import com.wolfram.repository.UserRepository;
import com.wolfram.service.ProductService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;


@RestController
@RequestMapping("/admin/products")
public class ProductManagementController {

    private static final Logger logger = LoggerFactory.getLogger(ProductManagementController.class);
    private static final Set<String> ALLOWED_ROLES = Set.of("ADMIN", "PRODUCT_MANAGER");

    private final ProductService productService;
    private final UserRepository userRepository;
    private final BrandRepository brandRepository;
    private final CategoryRepository categoryRepository;
    private final ProductImageRepository productImageRepository;

    @Value("${static.files.path:src/main/resources/static}")
    private String staticFilesPath;

    public ProductManagementController(
            ProductService productService,
            UserRepository userRepository,
            BrandRepository brandRepository,
            CategoryRepository categoryRepository,
            ProductImageRepository productImageRepository) {
        this.productService = productService;
        this.userRepository = userRepository;
        this.brandRepository = brandRepository;
        this.categoryRepository = categoryRepository;
        this.productImageRepository = productImageRepository;
    }

    private void verifyAccess(Authentication authentication) {
        Long userId = (Long) authentication.getPrincipal();
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        if (!ALLOWED_ROLES.contains(user.getRole())) {
            logger.warn("Unauthorized product management access attempt by user {} (role: {})",
                user.getEmail(), user.getRole());
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You do not have permission to manage products.");
        }
    }

    @GetMapping
    public Page<ProductDto> listProducts(
            Authentication authentication,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "999") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "asc") String direction) {
        verifyAccess(authentication);

        Sort.Direction dir = "desc".equalsIgnoreCase(direction) ? Sort.Direction.DESC : Sort.Direction.ASC;
        Sort sort = Sort.by(dir, sortBy);
        Pageable pageable = PageRequest.of(page, size, sort);

        return productService.list(pageable);
    }

    @GetMapping("/{id}")
    public ProductDto getProduct(Authentication authentication, @PathVariable Long id) {
        verifyAccess(authentication);
        return productService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProductDto createProduct(
            Authentication authentication,
            @Valid @RequestBody CreateProductRequest request) {
        verifyAccess(authentication);

        Long userId = (Long) authentication.getPrincipal();
        User staffUser = userRepository.findById(userId).orElse(null);
        logger.info("Product created by staff {} (role: {})",
            staffUser != null ? staffUser.getEmail() : userId,
            staffUser != null ? staffUser.getRole() : "unknown");

        return productService.create(request);
    }

    @PatchMapping("/{id}")
    public ProductDto updateProduct(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody UpdateProductRequest request) {
        verifyAccess(authentication);

        Long userId = (Long) authentication.getPrincipal();
        User staffUser = userRepository.findById(userId).orElse(null);
        logger.info("Product {} updated by staff {} (role: {})", id,
            staffUser != null ? staffUser.getEmail() : userId,
            staffUser != null ? staffUser.getRole() : "unknown");

        return productService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProduct(Authentication authentication, @PathVariable Long id) {
        verifyAccess(authentication);

        Long userId = (Long) authentication.getPrincipal();
        User staffUser = userRepository.findById(userId).orElse(null);
        logger.info("Product {} deleted by staff {} (role: {})", id,
            staffUser != null ? staffUser.getEmail() : userId,
            staffUser != null ? staffUser.getRole() : "unknown");

        productService.delete(id);
    }

    // Pildi üleslaadimine

    @PostMapping("/images/upload")
    public Map<String, String> uploadImage(
            Authentication authentication,
            @RequestParam("file") MultipartFile file) throws IOException {
        verifyAccess(authentication);

        String contentType = file.getContentType();
        if (contentType == null || !contentType.startsWith("image/")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only image files are allowed");
        }

        String originalName = file.getOriginalFilename();
        String ext = (originalName != null && originalName.contains("."))
                ? originalName.substring(originalName.lastIndexOf("."))
                : ".png";
        String safeName = (originalName != null)
                ? originalName.replaceAll("[^a-zA-Z0-9._-]", "_")
                : System.currentTimeMillis() + ext;

        Path productsDir = Path.of(staticFilesPath, "images", "products");
        Files.createDirectories(productsDir);
        Path target = productsDir.resolve(safeName);

        if (Files.exists(target)) {
            safeName = System.currentTimeMillis() + "_" + safeName;
            target = productsDir.resolve(safeName);
        }

        file.transferTo(target);
        logger.info("Product image uploaded: {}", safeName);

        String url = "/api/static/images/products/" + safeName;
        return Map.of("url", url, "filename", safeName);
    }

    // Ümbernimetamniene

    @Transactional
    @PatchMapping("/images/rename")
    public Map<String, String> renameImage(
            Authentication authentication,
            @RequestBody Map<String, String> request) throws IOException {
        verifyAccess(authentication);

        String oldFilename = request.get("oldFilename");
        String newFilename = request.get("newFilename");

        if (oldFilename == null || oldFilename.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "oldFilename is required");
        }
        if (newFilename == null || newFilename.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "newFilename is required");
        }

        String safeNewName = newFilename.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (safeNewName.isBlank() || safeNewName.equals(".") || safeNewName.equals("..")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid filename");
        }

        Path productsDir = Path.of(staticFilesPath, "images", "products").normalize().toAbsolutePath();
        Path oldFile = productsDir.resolve(oldFilename).normalize();
        Path newFile = productsDir.resolve(safeNewName).normalize();

        if (!oldFile.startsWith(productsDir) || !newFile.startsWith(productsDir)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid filename");
        }

        if (!Files.exists(oldFile)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Original image file not found");
        }

        if (Files.exists(newFile)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A file with that name already exists");
        }

        // Ümnbernimetamine
        Files.move(oldFile, newFile);

        // Uuendamine
        String oldUrl = "/api/static/images/products/" + oldFilename;
        String newUrl = "/api/static/images/products/" + safeNewName;
        int updatedCount = productImageRepository.updateUrlByOldUrl(oldUrl, newUrl);

        logger.info("Product image renamed: {} -> {} ({} database references updated)", oldFilename, safeNewName, updatedCount);

        return Map.of("url", newUrl, "filename", safeNewName, "updatedReferences", String.valueOf(updatedCount));
    }

    // Kustutamine

    @Transactional
    @DeleteMapping("/images/{filename:.+}")
    public Map<String, String> deleteImage(
            Authentication authentication,
            @PathVariable String filename) throws IOException {
        verifyAccess(authentication);

        if (filename == null || filename.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Filename is required");
        }

        Path productsDir = Path.of(staticFilesPath, "images", "products").normalize().toAbsolutePath();
        Path target = productsDir.resolve(filename).normalize();

        if (!target.startsWith(productsDir)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid filename");
        }

        if (!Files.deleteIfExists(target)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image file not found");
        }

        String url = "/api/static/images/products/" + filename;
        int removedCount = productImageRepository.deleteAllByUrl(url);

        logger.info("Product image deleted: {} ({} database references removed)", filename, removedCount);
        return Map.of("message", "Image deleted successfully", "removedReferences", String.valueOf(removedCount));
    }

    //  Bulk Upload funktsioonid


    @PostMapping("/bulk-upload")
    public Map<String, Object> bulkUpload(
            Authentication authentication,
            @RequestParam("dataFile") MultipartFile dataFile,
            @RequestParam(value = "imagesZip", required = false) MultipartFile imagesZip) throws IOException {
        verifyAccess(authentication);

        Long userId = (Long) authentication.getPrincipal();
        User staffUser = userRepository.findById(userId).orElse(null);
        logger.info("Bulk product upload initiated by staff {} (role: {})",
            staffUser != null ? staffUser.getEmail() : userId,
            staffUser != null ? staffUser.getRole() : "unknown");

        String filename = dataFile.getOriginalFilename();
        if (filename == null || filename.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Data file name is required");
        }
        String lowerFilename = filename.toLowerCase();
        boolean isJson = lowerFilename.endsWith(".json");
        boolean isCsv = lowerFilename.endsWith(".csv");
        if (!isJson && !isCsv) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Data file must be .json or .csv");
        }

        List<BulkProductEntry> entries;
        try {
            entries = isJson ? parseJsonDataFile(dataFile) : parseCsvDataFile(dataFile);
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Failed to parse data file: " + e.getMessage());
        }
        if (entries.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Data file contains no products");
        }

        Map<String, String> savedImageUrls = new LinkedHashMap<>();
        if (imagesZip != null && !imagesZip.isEmpty()) {
            Map<String, byte[]> extractedImages = extractZipImages(imagesZip);
            for (Map.Entry<String, byte[]> imgEntry : extractedImages.entrySet()) {
                String imgUrl = saveImageBytes(imgEntry.getKey(), imgEntry.getValue());
                savedImageUrls.put(imgEntry.getKey(), imgUrl);
            }
            logger.info("Extracted and saved {} images from ZIP", savedImageUrls.size());
        }

        // Toodete loomine
        List<Map<String, Object>> results = new ArrayList<>();
        int successCount = 0;
        int failCount = 0;

        for (int i = 0; i < entries.size(); i++) {
            BulkProductEntry entry = entries.get(i);
            try {
                // BLoome failinimedest nimekirja
                List<CreateProductRequest.CreateImage> images = new ArrayList<>();
                if (entry.imageFilenames() != null) {
                    for (int j = 0; j < entry.imageFilenames().size(); j++) {
                        String imgName = entry.imageFilenames().get(j).trim();
                        if (imgName.isEmpty()) continue;
                        String url = savedImageUrls.getOrDefault(imgName,
                            "/api/static/images/products/" + imgName);
                        images.add(new CreateProductRequest.CreateImage(
                            url, imgName.replaceAll("\\.[^.]+$", ""), j));
                    }
                }

                CreateProductRequest request = new CreateProductRequest(
                    entry.sku(), entry.name(), entry.description(),
                    entry.priceCents(),
                    entry.currency() != null ? entry.currency() : "EUR",
                    entry.stock() != null ? entry.stock() : 0,
                    entry.brandId(), entry.categoryId(),
                    null, null, null, null,
                    images.isEmpty() ? null : images,
                    null, null, null);

                ProductDto created = productService.create(request);
                results.add(Map.of("row", i + 1, "status", "success",
                    "name", entry.name(), "id", created.id()));
                successCount++;
            } catch (Exception e) {
                String errorName = entry.name() != null ? entry.name() : "(row " + (i + 1) + ")";
                results.add(Map.of("row", i + 1, "status", "error",
                    "name", errorName, "error", e.getMessage()));
                failCount++;
            }
        }

        logger.info("Bulk upload complete: {} success, {} failed out of {} total",
            successCount, failCount, entries.size());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("totalProcessed", entries.size());
        response.put("successCount", successCount);
        response.put("failCount", failCount);
        response.put("imagesUploaded", savedImageUrls.size());
        response.put("results", results);
        return response;
    }

    // Bulk upload Funktsioonid 
    private record BulkProductEntry(
        String sku, String name, String description,
        Integer priceCents, String currency, Integer stock,
        Long brandId, Long categoryId,
        List<String> imageFilenames) {}

    //  JSON funktsioonid

    private List<BulkProductEntry> parseJsonDataFile(MultipartFile file) throws IOException {
        ObjectMapper mapper = new ObjectMapper();
        JsonNode root = mapper.readTree(file.getInputStream());
        if (!root.isArray()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "JSON file must contain an array of product objects");
        }

        List<BulkProductEntry> entries = new ArrayList<>();
        for (int i = 0; i < root.size(); i++) {
            JsonNode node = root.get(i);
            String name = jsonText(node, "name");
            if (name == null || name.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Item " + (i + 1) + ": 'name' is required");
            }
            Integer priceCents = jsonInt(node, "priceCents");
            if (priceCents == null || priceCents <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Item " + (i + 1) + " ('" + name + "'): 'priceCents' must be a positive integer");
            }

            List<String> imageFilenames = new ArrayList<>();
            JsonNode imagesNode = node.get("images");
            if (imagesNode != null && imagesNode.isArray()) {
                for (JsonNode imgNode : imagesNode) {
                    if (imgNode.isTextual() && !imgNode.asText().isBlank()) {
                        imageFilenames.add(imgNode.asText().trim());
                    }
                }
            }

            entries.add(new BulkProductEntry(
                jsonText(node, "sku"), name, jsonText(node, "description"),
                priceCents, jsonText(node, "currency"), jsonInt(node, "stock"),
                jsonLong(node, "brandId"), jsonLong(node, "categoryId"),
                imageFilenames));
        }
        return entries;
    }

    private static String jsonText(JsonNode node, String field) {
        JsonNode n = node.get(field);
        return (n != null && n.isTextual()) ? n.asText() : null;
    }

    private static Integer jsonInt(JsonNode node, String field) {
        JsonNode n = node.get(field);
        return (n != null && n.isNumber()) ? n.asInt() : null;
    }

    private static Long jsonLong(JsonNode node, String field) {
        JsonNode n = node.get(field);
        return (n != null && n.isNumber()) ? n.asLong() : null;
    }


    private List<BulkProductEntry> parseCsvDataFile(MultipartFile file) throws IOException {
        String content = new String(file.getBytes(), StandardCharsets.UTF_8);
        List<String[]> rows = parseCsvRows(content);
        if (rows.size() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "CSV file must have a header row and at least one data row");
        }

        String[] header = rows.get(0);
        Map<String, Integer> colIdx = new LinkedHashMap<>();
        for (int i = 0; i < header.length; i++) {
            colIdx.put(header[i].trim().toLowerCase(), i);
        }
        if (!colIdx.containsKey("name")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV must have a 'name' column");
        }
        if (!colIdx.containsKey("pricecents")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV must have a 'priceCents' column");
        }

        List<BulkProductEntry> entries = new ArrayList<>();
        for (int r = 1; r < rows.size(); r++) {
            String[] row = rows.get(r);
            if (row.length == 0 || (row.length == 1 && row[0].isBlank())) continue;

            String name = csvField(row, colIdx, "name");
            if (name == null || name.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Row " + (r + 1) + ": 'name' is required");
            }
            String priceStr = csvField(row, colIdx, "pricecents");
            Integer priceCents;
            try {
                priceCents = Integer.parseInt(priceStr != null ? priceStr.trim() : "");
            } catch (NumberFormatException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Row " + (r + 1) + ": 'priceCents' must be a valid integer");
            }

            List<String> imageFilenames = new ArrayList<>();
            String imagesStr = csvField(row, colIdx, "images");
            if (imagesStr != null && !imagesStr.isBlank()) {
                for (String img : imagesStr.split(";")) {
                    if (!img.trim().isEmpty()) imageFilenames.add(img.trim());
                }
            }

            entries.add(new BulkProductEntry(
                csvField(row, colIdx, "sku"), name,
                csvField(row, colIdx, "description"), priceCents,
                csvField(row, colIdx, "currency"),
                parseCsvInt(csvField(row, colIdx, "stock")),
                parseCsvLong(csvField(row, colIdx, "brandid")),
                parseCsvLong(csvField(row, colIdx, "categoryid")),
                imageFilenames));
        }
        return entries;
    }

    private static String csvField(String[] row, Map<String, Integer> colIdx, String col) {
        Integer idx = colIdx.get(col);
        if (idx == null || idx >= row.length) return null;
        String val = row[idx].trim();
        return val.isEmpty() ? null : val;
    }

    private static Integer parseCsvInt(String val) {
        if (val == null || val.isBlank()) return null;
        try { return Integer.parseInt(val.trim()); } catch (NumberFormatException e) { return null; }
    }

    private static Long parseCsvLong(String val) {
        if (val == null || val.isBlank()) return null;
        try { return Long.parseLong(val.trim()); } catch (NumberFormatException e) { return null; }
    }


    // CSV parser
    private static List<String[]> parseCsvRows(String content) {
        List<String[]> rows = new ArrayList<>();
        List<String> currentRow = new ArrayList<>();
        StringBuilder field = new StringBuilder();
        boolean inQuotes = false;
        int len = content.length();

        for (int i = 0; i < len; i++) {
            char c = content.charAt(i);
            if (inQuotes) {
                if (c == '"') {
                    if (i + 1 < len && content.charAt(i + 1) == '"') {
                        field.append('"');
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    field.append(c);
                }
            } else {
                if (c == '"') {
                    inQuotes = true;
                } else if (c == ',') {
                    currentRow.add(field.toString());
                    field.setLength(0);
                } else if (c == '\n') {
                    currentRow.add(field.toString());
                    field.setLength(0);
                    rows.add(currentRow.toArray(new String[0]));
                    currentRow = new ArrayList<>();
                } else if (c != '\r') {
                    field.append(c);
                }
            }
        }
        if (field.length() > 0 || !currentRow.isEmpty()) {
            currentRow.add(field.toString());
            rows.add(currentRow.toArray(new String[0]));
        }
        return rows;
    }

    // ZIP 

    private Map<String, byte[]> extractZipImages(MultipartFile zipFile) throws IOException {
        Map<String, byte[]> images = new LinkedHashMap<>();
        Set<String> imageExtensions = Set.of(".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg");
        long totalSize = 0;
        long maxTotalSize = 500L * 1024 * 1024; 
        // 500 MB on piir

        try (ZipInputStream zis = new ZipInputStream(zipFile.getInputStream())) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if (entry.isDirectory()) continue;

                String entryName = entry.getName();
                String simpleName = entryName.contains("/")
                    ? entryName.substring(entryName.lastIndexOf('/') + 1)
                    : entryName;
                if (simpleName.isEmpty() || simpleName.startsWith(".")) continue;

                if (entryName.contains("..")) continue;

                String lowerName = simpleName.toLowerCase();
                boolean isImage = imageExtensions.stream().anyMatch(lowerName::endsWith);
                if (!isImage) continue;

                byte[] bytes = zis.readAllBytes();
                totalSize += bytes.length;
                if (totalSize > maxTotalSize) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "ZIP file contents exceed maximum allowed size (500 MB)");
                }
                images.put(simpleName, bytes);
                zis.closeEntry();
            }
        }
        return images;
    }

    // Piltide salvestamine

    private String saveImageBytes(String filename, byte[] data) throws IOException {
        String safeName = filename.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (safeName.isBlank() || safeName.equals(".") || safeName.equals("..")) {
            safeName = System.currentTimeMillis() + ".png";
        }

        Path productsDir = Path.of(staticFilesPath, "images", "products");
        Files.createDirectories(productsDir);
        Path target = productsDir.resolve(safeName);

        if (Files.exists(target)) {
            safeName = System.currentTimeMillis() + "_" + safeName;
            target = productsDir.resolve(safeName);
        }

        Files.write(target, data);
        return "/api/static/images/products/" + safeName;
    }

    // Brändide CRUD funktsioonid

    @GetMapping("/brands")
    public List<Map<String, Object>> listBrands(Authentication authentication) {
        verifyAccess(authentication);
        return brandRepository.findAll(Sort.by("name")).stream()
            .map(b -> Map.<String, Object>of("id", b.getId(), "name", b.getName()))
            .toList();
    }

    @PostMapping("/brands")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createBrand(Authentication authentication, @RequestBody Map<String, String> body) {
        verifyAccess(authentication);
        String name = body.get("name");
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Brand name is required");
        }
        String slug = toSlug(name);
        if (brandRepository.findBySlug(slug).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A brand with this name already exists");
        }
        Brand brand = Brand.builder().name(name.trim()).slug(slug).build();
        Brand saved = brandRepository.save(brand);
        logger.info("Brand '{}' created by staff", saved.getName());
        return Map.of("id", saved.getId(), "name", saved.getName());
    }

    @PutMapping("/brands/{id}")
    public Map<String, Object> updateBrand(Authentication authentication, @PathVariable Long id, @RequestBody Map<String, String> body) {
        verifyAccess(authentication);
        Brand brand = brandRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brand not found"));
        String name = body.get("name");
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Brand name is required");
        }
        String slug = toSlug(name);
        brandRepository.findBySlug(slug).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A brand with this name already exists");
            }
        });
        brand.setName(name.trim());
        brand.setSlug(slug);
        Brand saved = brandRepository.save(brand);
        logger.info("Brand '{}' (id={}) updated by staff", saved.getName(), saved.getId());
        return Map.of("id", saved.getId(), "name", saved.getName());
    }

    @DeleteMapping("/brands/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBrand(Authentication authentication, @PathVariable Long id) {
        verifyAccess(authentication);
        if (!brandRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Brand not found");
        }
        try {
            brandRepository.deleteById(id);
            brandRepository.flush();
            logger.info("Brand id={} deleted by staff", id);
        } catch (DataIntegrityViolationException ex) {
            String cause = ex.getMostSpecificCause() != null ? ex.getMostSpecificCause().getMessage() : ex.getMessage();
            logger.warn("Failed to delete brand id={} due to integrity constraint: {}", id, cause);
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Brand cannot be deleted because it is still referenced by other records.");
        }
    }

    // Kategooria CRUD funktsioonid

    @GetMapping("/categories")
    public List<Map<String, Object>> listCategories(Authentication authentication) {
        verifyAccess(authentication);
        return categoryRepository.findAll(Sort.by("name")).stream()
            .map(c -> Map.<String, Object>of("id", c.getId(), "name", c.getName()))
            .toList();
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createCategory(Authentication authentication, @RequestBody Map<String, String> body) {
        verifyAccess(authentication);
        String name = body.get("name");
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category name is required");
        }
        String slug = toSlug(name);
        if (categoryRepository.findBySlug(slug).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A category with this name already exists");
        }
        Category category = Category.builder().name(name.trim()).slug(slug).build();
        Category saved = categoryRepository.save(category);
        logger.info("Category '{}' created by staff", saved.getName());
        return Map.of("id", saved.getId(), "name", saved.getName());
    }

    @PutMapping("/categories/{id}")
    public Map<String, Object> updateCategory(Authentication authentication, @PathVariable Long id, @RequestBody Map<String, String> body) {
        verifyAccess(authentication);
        Category category = categoryRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        String name = body.get("name");
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category name is required");
        }
        String slug = toSlug(name);
        categoryRepository.findBySlug(slug).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A category with this name already exists");
            }
        });
        category.setName(name.trim());
        category.setSlug(slug);
        Category saved = categoryRepository.save(category);
        logger.info("Category '{}' (id={}) updated by staff", saved.getName(), saved.getId());
        return Map.of("id", saved.getId(), "name", saved.getName());
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(Authentication authentication, @PathVariable Long id) {
        verifyAccess(authentication);
        if (!categoryRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found");
        }
        try {
            categoryRepository.deleteById(id);
            categoryRepository.flush();
            logger.info("Category id={} deleted by staff", id);
        } catch (DataIntegrityViolationException ex) {
            String cause = ex.getMostSpecificCause() != null ? ex.getMostSpecificCause().getMessage() : ex.getMessage();
            logger.warn("Failed to delete category id={} due to integrity constraint: {}", id, cause);
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Category cannot be deleted because it is still referenced by other records.");
        }
    }

    // abimeetodid

    private static String toSlug(String name) {
        return name.trim().toLowerCase()
            .replaceAll("[^a-z0-9\\s-]", "")
            .replaceAll("\\s+", "-")
            .replaceAll("-+", "-")
            .replaceAll("^-|-$", "");
    }
}
