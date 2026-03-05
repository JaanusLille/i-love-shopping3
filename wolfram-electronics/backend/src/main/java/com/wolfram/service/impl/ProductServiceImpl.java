package com.wolfram.service.impl;

import com.wolfram.dto.*;
import com.wolfram.dto.request.CreateProductRequest;
import com.wolfram.dto.request.UpdateProductRequest;
import org.springframework.data.domain.PageRequest;
import com.wolfram.model.*;
import com.wolfram.model.details.DesktopDetails;
import com.wolfram.model.details.LaptopDetails;
import com.wolfram.model.details.MonitorDetails;
import com.wolfram.repository.CartItemRepository;
import com.wolfram.repository.OrderRepository;
import com.wolfram.repository.ProductRepository;
import com.wolfram.repository.ReviewRepository;
import com.wolfram.repository.ReviewVoteRepository;
import com.wolfram.service.ProductService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.criteria.*;
import jakarta.transaction.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional
public class ProductServiceImpl implements ProductService {
    private static final Logger logger = LoggerFactory.getLogger(ProductServiceImpl.class);

    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final CartItemRepository cartItemRepository;
    private final ReviewRepository reviewRepository;
    private final ReviewVoteRepository reviewVoteRepository;

    @PersistenceContext
    private EntityManager em;

    public ProductServiceImpl(
            ProductRepository productRepository,
            OrderRepository orderRepository,
            CartItemRepository cartItemRepository,
            ReviewRepository reviewRepository,
            ReviewVoteRepository reviewVoteRepository) {
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.cartItemRepository = cartItemRepository;
        this.reviewRepository = reviewRepository;
        this.reviewVoteRepository = reviewVoteRepository;
    }

    // ---------------------------------------------------------------------------------------------
    // CREATE

    @Override
    public ProductDto create(CreateProductRequest req) {
        Product p = new Product();
        applyBasicFields(p, req);

        // relations
        if (req.brandId() != null)
            p.setBrand(em.getReference(Brand.class, req.brandId()));
        if (req.categoryId() != null)
            p.setCategory(em.getReference(Category.class, req.categoryId()));

        // ensure at most one details payload provided
        int detailsCount = (req.laptop() != null ? 1 : 0) + (req.monitor() != null ? 1 : 0)
                + (req.desktop() != null ? 1 : 0);
        if (detailsCount > 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Provide only one of laptop/monitor/desktop details");
        }

        // images
        if (req.images() != null) {
            for (CreateProductRequest.CreateImage img : req.images()) {
                ProductImage pi = ProductImage.builder()
                        .url(img.url()).alt(img.alt())
                        .sortOrder(img.sortOrder() == null ? 0 : img.sortOrder())
                        .build();
                p.addImage(pi);
            }
        }

        // laptop details
        if (req.laptop() != null) {
            LaptopDetails ld = LaptopDetails.builder()
                    .ramGb(req.laptop().ramGb())
                    .storageGb(req.laptop().storageGb())
                    .displayWidthMm(req.laptop().displayWidthMm())
                    .displayHeightMm(req.laptop().displayHeightMm())
                    .build();
            p.setLaptop(ld);
        }

        // monitor details
        if (req.monitor() != null) {
            MonitorDetails md = MonitorDetails.builder()
                    .sizeInches(req.monitor().sizeInches())
                    .resolutionWidth(req.monitor().resolutionWidth())
                    .resolutionHeight(req.monitor().resolutionHeight())
                    .refreshRateHz(req.monitor().refreshRateHz())
                    .panelType(req.monitor().panelType())
                    .build();
            p.setMonitor(md);
        }

        // desktop details
        if (req.desktop() != null) {
            DesktopDetails dd = DesktopDetails.builder()
                    .cpuModel(req.desktop().cpuModel())
                    .ramGb(req.desktop().ramGb())
                    .storageGb(req.desktop().storageGb())
                    .gpuModel(req.desktop().gpuModel())
                    .psuWattage(req.desktop().psuWattage())
                    .formFactor(req.desktop().formFactor())
                    .build();
            p.setDesktop(dd);
        }

        Product saved = productRepository.save(p);
        return ProductDto.from(saved);
    }

    // CREATE
    // ---------------------------------------------------------------------------------------------
    // READ

    @Override
    @Transactional(Transactional.TxType.SUPPORTS)
    public ProductDto get(Long id) {
        Product p = productRepository.findWithAllById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
        return ProductDto.from(p);
    }

    @Override
    @Transactional(Transactional.TxType.SUPPORTS)
    public ProductDto getBySlug(String slug) {
        Product p = productRepository.findWithAllBySlug(slug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
        return ProductDto.from(p);
    }

    // READ
    // ---------------------------------------------------------------------------------------------
    // READ (get all)

    @Override
    @Transactional(Transactional.TxType.SUPPORTS)
    public Page<ProductDto> list(Pageable pageable) {
        return productRepository.findAll(pageable).map(ProductDto::fromSummary);
    }

    @Override
    @Transactional(Transactional.TxType.SUPPORTS)
    public Page<ProductDto> listByCategorySlug(String slug, Pageable p) {
        return productRepository.findByCategory_Slug(slug, p)
                .map(ProductDto::from); 
    }



    // FILTRIGA OTSIMINE:::::: 



    @Override
    @Transactional(Transactional.TxType.REQUIRED)
    public FacetedSearchResponse searchWithFacets(FacetFilterRequest filters, Pageable pageable) {
        // sql errori logimised
        // System.out.println("!!!!!!!!!!=== ProductServiceImpl.searchWithFacets ===!!!!??????????????????????");
        // System.out.println("Input filtres - brands: " + filters.brands() + ", categories: " + filters.categories());
        // System.out.println("Input price - min: " + filters.minPriceCents() + ", max: " + filters.maxPriceCents());
        
        // oki
        // Teeme nii, et kui list on null/emty, siis teeme nii et eslle väärtus oleks "empty". 
        List<String> brandSlugs = (filters.brands() != null && !filters.brands().isEmpty()) 
                ? filters.brands() : new ArrayList<>();
        List<String> categorySlugs = (filters.categories() != null && !filters.categories().isEmpty()) 
                ? filters.categories() : new ArrayList<>();
        Integer minPriceCents = filters.minPriceCents();
        Integer maxPriceCents = filters.maxPriceCents();
        String searchTerm = filters.search();

        // System.out.println("Normalized filters - brandSlugs: " + brandSlugs + " (size: " + brandSlugs.size() + ")");
        // System.out.println("Normalized filters - categorySlugs: " + categorySlugs + " (size: " + categorySlugs.size() + ")");

        // 
        // ja paneme siia EntityGraph

        // System.out.println("Calling productRepository.findWithFilters");

        Page<Product> productsPage = productRepository.findWithFilters(
                brandSlugs.isEmpty() ? null : brandSlugs,
                categorySlugs.isEmpty() ? null : categorySlugs,
                minPriceCents,
                maxPriceCents,
                searchTerm,
                pageable
        );
        System.out.println("Found " + productsPage.getTotalElements() + " products");
        
        Page<ProductDto> productsDtoPage = productsPage.map(ProductDto::fromSummary);

        // GET facets (with same search filter so counts match visible products)
        // põhjus ilmselt selles et dto oli imelik 
        // System.out.println("Getting brand facets with categorySlugs: " + categorySlugs);

        List<FacetValue> brandFacets = getBrandFacets(categorySlugs, minPriceCents, maxPriceCents, searchTerm);
        // System.out.println("Got " + brandFacets.size() + " brand facets");
        // System.out.println("Getting category facets with brandSlugs: " + brandSlugs);
        // System.out.println("Got " + categoryFacets.size() + " category facets");
        
        // System.out.println("Getting price range...");
        List<FacetValue> categoryFacets = getCategoryFacets(brandSlugs, minPriceCents, maxPriceCents, searchTerm);
        Integer[] priceRange = getPriceRange(brandSlugs, categorySlugs, minPriceCents, maxPriceCents, searchTerm);
        // System.out.println("Price range: min=" + priceRange[0] + ", max=" + priceRange[1]);


        FacetsResponse facets = new FacetsResponse(
                brandFacets,
                categoryFacets,
                priceRange[0],
                priceRange[1]
        );

        return new FacetedSearchResponse(productsDtoPage, facets);
    }

    @Override
    @Transactional(Transactional.TxType.SUPPORTS)
    public List<ProductSuggestionDto> getSuggestions(String term, int limit) {
        List<Product> products = productRepository.findSuggestions(
                term, PageRequest.of(0, limit));
        return products.stream()
                .map(ProductSuggestionDto::from)
                .toList();
    }

    @Override
    @Transactional(Transactional.TxType.SUPPORTS)
    public List<ProductSuggestionDto> getRecommendationsBySlug(String slug, int limit) {
        Product baseProduct = productRepository.findWithAllBySlug(slug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));

        int safeLimit = Math.max(1, Math.min(limit, 12));
        int candidatePoolSize = Math.max(safeLimit * 8, 60);

        List<Product> pool = productRepository.findRecommendationPool(
                baseProduct.getId(),
                PageRequest.of(0, candidatePoolSize));

        if (pool.isEmpty()) {
            return List.of();
        }

        List<Product> v1Ordered = pool.stream()
                .sorted(buildV1Comparator(baseProduct))
                .toList();

        int preselectLimit = Math.max(safeLimit * 3, 24);
        List<Product> v1Candidates = v1Ordered.stream()
                .limit(preselectLimit)
                .toList();

        Map<Long, Double> scores = computeV2Scores(baseProduct, v1Candidates);
        return v1Candidates.stream()
                .sorted((a, b) -> {
                    int scoreCmp = Double.compare(
                            scores.getOrDefault(b.getId(), 0.0),
                            scores.getOrDefault(a.getId(), 0.0));
                    if (scoreCmp != 0) {
                        return scoreCmp;
                    }
                    return buildV1Comparator(baseProduct).compare(a, b);
                })
                .limit(safeLimit)
                .map(ProductSuggestionDto::from)
                .toList();
    }

    private Comparator<Product> buildV1Comparator(Product baseProduct) {
        return Comparator
                .comparing((Product candidate) -> isSameCategory(baseProduct, candidate), Comparator.reverseOrder())
                .thenComparing((Product candidate) -> isSameBrand(baseProduct, candidate), Comparator.reverseOrder())
                .thenComparing(Product::getAverageRating, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(Product::getRatingCount, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparingDouble((Product candidate) -> relativePriceDistance(baseProduct, candidate))
                .thenComparing(Product::getId, Comparator.nullsLast(Comparator.reverseOrder()));
    }

    private Map<Long, Double> computeV2Scores(Product baseProduct, List<Product> candidates) {
        Map<Long, Double> scores = new HashMap<>();
        if (candidates.isEmpty()) {
            return scores;
        }

        long minCreatedEpoch = candidates.stream()
                .map(Product::getCreatedAt)
                .filter(java.util.Objects::nonNull)
                .mapToLong(java.time.Instant::toEpochMilli)
                .min()
                .orElse(0L);
        long maxCreatedEpoch = candidates.stream()
                .map(Product::getCreatedAt)
                .filter(java.util.Objects::nonNull)
                .mapToLong(java.time.Instant::toEpochMilli)
                .max()
                .orElse(minCreatedEpoch);

        for (Product candidate : candidates) {
            double categoryMatch = isSameCategory(baseProduct, candidate) ? 1.0 : 0.0;
            double brandMatch = isSameBrand(baseProduct, candidate) ? 1.0 : 0.0;
            double ratingNorm = clamp01((candidate.getAverageRating() == null ? 0.0 : candidate.getAverageRating()) / 5.0);
            double ratingVolumeNorm = clamp01((candidate.getRatingCount() == null ? 0.0 : candidate.getRatingCount()) / 50.0);
            double priceSimilarity = 1.0 - relativePriceDistance(baseProduct, candidate);
            double recencyBoost = normalizeRecency(candidate.getCreatedAt(), minCreatedEpoch, maxCreatedEpoch);

            double score = (0.30 * categoryMatch)
                    + (0.20 * brandMatch)
                    + (0.20 * ratingNorm)
                    + (0.15 * ratingVolumeNorm)
                    + (0.10 * priceSimilarity)
                    + (0.05 * recencyBoost);

            scores.put(candidate.getId(), score);
        }

        return scores;
    }

    private static boolean isSameCategory(Product baseProduct, Product candidate) {
        if (baseProduct.getCategory() == null || candidate.getCategory() == null) {
            return false;
        }
        return baseProduct.getCategory().getId().equals(candidate.getCategory().getId());
    }

    private static boolean isSameBrand(Product baseProduct, Product candidate) {
        if (baseProduct.getBrand() == null || candidate.getBrand() == null) {
            return false;
        }
        return baseProduct.getBrand().getId().equals(candidate.getBrand().getId());
    }

    private static double relativePriceDistance(Product baseProduct, Product candidate) {
        int basePriceCents = baseProduct.getPriceCents() == null ? 0 : baseProduct.getPriceCents();
        int candidatePriceCents = candidate.getPriceCents() == null ? 0 : candidate.getPriceCents();
        double denominator = Math.max(1d, basePriceCents);
        return clamp01(Math.abs(candidatePriceCents - basePriceCents) / denominator);
    }

    private static double normalizeRecency(java.time.Instant createdAt, long minEpoch, long maxEpoch) {
        if (createdAt == null) {
            return 0.0;
        }
        if (maxEpoch <= minEpoch) {
            return 1.0;
        }
        long epoch = createdAt.toEpochMilli();
        return clamp01((epoch - minEpoch) / (double) (maxEpoch - minEpoch));
    }

    private static double clamp01(double value) {
        if (value < 0.0) {
            return 0.0;
        }
        if (value > 1.0) {
            return 1.0;
        }
        return value;
    }

    private Specification<Product> buildSpecification(
            List<String> brandSlugs,
            List<String> categorySlugs,
            Integer minPriceCents,
            Integer maxPriceCents) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (brandSlugs != null && !brandSlugs.isEmpty()) {
                predicates.add(root.get("brand").get("slug").in(brandSlugs));
            }
            if (categorySlugs != null && !categorySlugs.isEmpty()) {
                predicates.add(root.get("category").get("slug").in(categorySlugs));
            }
            if (minPriceCents != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("priceCents"), minPriceCents));
            }
            if (maxPriceCents != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("priceCents"), maxPriceCents));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private List<FacetValue> getBrandFacets(
            List<String> categorySlugs,
            Integer minPriceCents,
            Integer maxPriceCents,
            String searchTerm) {

        List<String> categoryFilter = (categorySlugs != null && !categorySlugs.isEmpty()) 
                ? categorySlugs : new ArrayList<>();
        // System.out.println("getBrandFacets - categoryFilter: " + categoryFilter + " (size: " + categoryFilter.size() + ", isNull: " + (categorySlugs == null) + ")");
        // System.out.println("getBrandFacets - minPriceCents: " + minPriceCents + ", maxPriceCents: " + maxPriceCents);
        
        try {
            List<Object[]> results = productRepository.getBrandFacetsCustom(
                    categoryFilter,
                    minPriceCents,
                    maxPriceCents,
                    searchTerm
            );
            // System.out.println("getBrandFacets - query succeeded, got " + results.size() + " results");

            return results.stream()
                    .map(row -> new FacetValue(
                            // name: 
                            (String) row[0],
                              // slug: 
                            (String) row[1],
                              // count: 
                            ((Number) row[2]).longValue()
                    ))
                    .collect(Collectors.toList());
        } catch (Exception e) {
            System.err.println("ERROR in getBrandFacets: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

    private List<FacetValue> getCategoryFacets(
            List<String> brandSlugs,
            Integer minPriceCents,
            Integer maxPriceCents,
            String searchTerm) {
        // list ssiia: 
        List<String> brandFilter = (brandSlugs != null && !brandSlugs.isEmpty()) 
                ? brandSlugs : new ArrayList<>();
        // System.out.println("getCategoryFacets - brandFilter: " + brandFilter + " (size: " + brandFilter.size() + ", isNull: " + (brandSlugs == null) + ")");

        
        try {
            List<Object[]> results = productRepository.getCategoryFacetsCustom(
                    brandFilter,
                    minPriceCents,
                    maxPriceCents,
                    searchTerm
            );
            // System.out.println("getCategoryFacets - query succeeded, got " + results.size() + " results");

            return results.stream()
                    .map(row -> new FacetValue(
                            (String) row[0],
                            (String) row[1],
                            ((Number) row[2]).longValue() 
                    ))
                    .collect(Collectors.toList());
        } catch (Exception e) {
            System.err.println("ERROR in getCategoryFacets: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

    private Integer[] getPriceRange(
            List<String> brandSlugs,
            List<String> categorySlugs,
            Integer minPriceCents,
            Integer maxPriceCents,
            String searchTerm) {
        // List siia: 
        List<String> brandFilter = (brandSlugs != null && !brandSlugs.isEmpty()) 
                ? brandSlugs : new ArrayList<>();
        List<String> categoryFilter = (categorySlugs != null && !categorySlugs.isEmpty()) 
                ? categorySlugs : new ArrayList<>();
        // System.out.println("getPriceRange - brandFilter: " + brandFilter + ", categoryFilter: " + categoryFilter);

        
        try {
            Object[] result = productRepository.getPriceRangeCustom(
                    brandFilter,
                    categoryFilter,
                    minPriceCents,
                    maxPriceCents,
                    searchTerm
            );
            // System.out.println("getPriceRange - query succeeded, result: " + java.util.Arrays.toString(result));

            Integer min = result[0] != null ? ((Number) result[0]).intValue() : null;
            Integer max = result[1] != null ? ((Number) result[1]).intValue() : null;

            return new Integer[]{min, max};
        } catch (Exception e) {
            // System.err.println("ERROR in getPriceRange: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

    // READ (get all)
    // ---------------------------------------------------------------------------------------------
    // UPTADE

    @Override
    public ProductDto update(Long id, UpdateProductRequest req) {
        Product p = productRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));

        applyPatch(p, req);

        if (req.brandId() != null)
            p.setBrand(em.getReference(Brand.class, req.brandId()));
        if (req.categoryId() != null)
            p.setCategory(em.getReference(Category.class, req.categoryId()));

        // images (replace if provided)
        if (req.images() != null) {
            List<ProductImage> fresh = new ArrayList<>();
            for (UpdateProductRequest.ImagePatch img : req.images()) {
                ProductImage pi = ProductImage.builder()
                        .url(img.url()).alt(img.alt())
                        .sortOrder(img.sortOrder() == null ? 0 : img.sortOrder())
                        .build();
                pi.setProduct(p);
                fresh.add(pi);
            }
            p.getImages().clear();
            p.getImages().addAll(fresh);
        }

        // ensure at most one details payload provided in patch
        int detailsCount = (req.laptop() != null ? 1 : 0) + (req.monitor() != null ? 1 : 0)
                + (req.desktop() != null ? 1 : 0);
        if (detailsCount > 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Provide only one of laptop/monitor/desktop details in patch");
        }

        // laptop patch
        if (req.laptop() != null) {
            if (p.getLaptop() == null)
                p.setLaptop(LaptopDetails.builder().build());
            LaptopDetails ld = p.getLaptop();
            if (req.laptop().ramGb() != null)
                ld.setRamGb(req.laptop().ramGb());
            if (req.laptop().storageGb() != null)
                ld.setStorageGb(req.laptop().storageGb());
            if (req.laptop().displayWidthMm() != null)
                ld.setDisplayWidthMm(req.laptop().displayWidthMm());
            if (req.laptop().displayHeightMm() != null)
                ld.setDisplayHeightMm(req.laptop().displayHeightMm());
            // clear other types if switching
            p.setMonitor(null);
            p.setDesktop(null);
        }

        // monitor patch
        if (req.monitor() != null) {
            if (p.getMonitor() == null)
                p.setMonitor(MonitorDetails.builder().build());
            MonitorDetails md = p.getMonitor();
            if (req.monitor().sizeInches() != null)
                md.setSizeInches(req.monitor().sizeInches());
            if (req.monitor().resolutionWidth() != null)
                md.setResolutionWidth(req.monitor().resolutionWidth());
            if (req.monitor().resolutionHeight() != null)
                md.setResolutionHeight(req.monitor().resolutionHeight());
            if (req.monitor().refreshRateHz() != null)
                md.setRefreshRateHz(req.monitor().refreshRateHz());
            if (req.monitor().panelType() != null)
                md.setPanelType(req.monitor().panelType());
            // clear others if switching
            p.setLaptop(null);
            p.setDesktop(null);
        }

        // desktop patch
        if (req.desktop() != null) {
            if (p.getDesktop() == null)
                p.setDesktop(DesktopDetails.builder().build());
            DesktopDetails dd = p.getDesktop();
            if (req.desktop().cpuModel() != null)
                dd.setCpuModel(req.desktop().cpuModel());
            if (req.desktop().ramGb() != null)
                dd.setRamGb(req.desktop().ramGb());
            if (req.desktop().storageGb() != null)
                dd.setStorageGb(req.desktop().storageGb());
            if (req.desktop().gpuModel() != null)
                dd.setGpuModel(req.desktop().gpuModel());
            if (req.desktop().psuWattage() != null)
                dd.setPsuWattage(req.desktop().psuWattage());
            if (req.desktop().formFactor() != null)
                dd.setFormFactor(req.desktop().formFactor());
            // clear others if switching
            p.setLaptop(null);
            p.setMonitor(null);
        }

        Product saved = productRepository.save(p);
        return productRepository.findWithAllById(saved.getId())
                .map(ProductDto::from)
                .orElseGet(() -> ProductDto.from(saved));
    }

    // UPTADE
    // ---------------------------------------------------------------------------------------------
    // DELETE

    @Override
    public void delete(Long id) {
        if (!productRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found");
        }

        if (orderRepository.existsByItemsProductId(id)) {
            logger.warn("Failed to delete product id={} because it is connected to one or more orders", id);
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Product cannot be deleted because it is connected to one or more orders.");
        }

        // Product is not linked to order history, so we can safely remove dependent records.
        List<Long> reviewIds = reviewRepository.findIdsByProductId(id);
        for (Long reviewId : reviewIds) {
            reviewVoteRepository.deleteByReviewId(reviewId);
        }
        reviewRepository.deleteByProductId(id);
        cartItemRepository.deleteByProductId(id);

        try {
            productRepository.deleteById(id);
            productRepository.flush();
            logger.info("Product id={} hard-deleted by staff (no order references)", id);
        } catch (DataIntegrityViolationException ex) {
            String cause = ex.getMostSpecificCause() != null ? ex.getMostSpecificCause().getMessage() : ex.getMessage();
            logger.warn("Failed to delete product id={} due to integrity constraint: {}", id, cause);
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Product cannot be deleted because it is still referenced by other records.");
        }
    }

    // DELETE
    // ---------------------------------------------------------------------------------------------
    // HELPER METHODS

    private static void applyBasicFields(Product p, CreateProductRequest req) {
        p.setSku(req.sku());
        p.setName(req.name());
        p.setDescription(req.description());
        p.setPriceCents(req.priceCents());
        if (req.currency() != null)
            p.setCurrency(req.currency());
        if (req.stock() != null)
            p.setStock(req.stock());
        p.setWeightGrams(req.weightGrams());
        p.setLengthMm(req.lengthMm());
        p.setWidthMm(req.widthMm());
        p.setHeightMm(req.heightMm());
    }

    private static void applyPatch(Product p, UpdateProductRequest req) {
        if (req.sku() != null)
            p.setSku(req.sku());
        if (req.name() != null)
            p.setName(req.name());
        if (req.description() != null)
            p.setDescription(req.description());
        if (req.priceCents() != null)
            p.setPriceCents(req.priceCents());
        if (req.currency() != null)
            p.setCurrency(req.currency());
        if (req.stock() != null)
            p.setStock(req.stock());
        if (req.weightGrams() != null)
            p.setWeightGrams(req.weightGrams());
        if (req.lengthMm() != null)
            p.setLengthMm(req.lengthMm());
        if (req.widthMm() != null)
            p.setWidthMm(req.widthMm());
        if (req.heightMm() != null)
            p.setHeightMm(req.heightMm());
    }

    // HELPER METHODS
    // ---------------------------------------------------------------------------------------------
}
