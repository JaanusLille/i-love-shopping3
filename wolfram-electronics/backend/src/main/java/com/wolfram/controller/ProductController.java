package com.wolfram.controller;

import com.wolfram.dto.FacetFilterRequest;
import com.wolfram.dto.FacetedSearchResponse;
import com.wolfram.dto.ProductDto;
import com.wolfram.dto.ProductSuggestionDto;
import com.wolfram.dto.request.CreateProductRequest;
import com.wolfram.dto.request.UpdateProductRequest;
import com.wolfram.service.ProductService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/products")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    // List (Uses "summary page" DTO (ehitan hiljem uuesrti) )
    @GetMapping
    public Page<ProductDto> list(
            // @RequestParam(defaultValue = "timing"
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "relevance") String sortBy) {
        Pageable pageable = buildPageable(page, size, sortBy);
        return productService.list(pageable);
    }

    @GetMapping(params = "category")
    public Page<ProductDto> listByCategory(
            @RequestParam String category,
            // pagination (teisisõnu leheküljenumbrid)
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "relevance") String sortBy) {
        Pageable pageable = buildPageable(page, size, sortBy);
        return productService.listByCategorySlug(category, pageable);
    }

    // Otsingu EndPoint:  ------------------------------------------------------------------------

    @GetMapping("/search")
    public FacetedSearchResponse searchWithFacets(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) List<String> brands,
            @RequestParam(required = false) List<String> categories,
            @RequestParam(required = false) Integer minPriceCents,
            @RequestParam(required = false) Integer maxPriceCents,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "relevance") String sortBy) {

            // Need on vajalikud sql errori leidmiseks: 
            // Parem neid päris mittte kustutada
            // System.out.println("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            // System.out.println("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            // System.out.println("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            // System.out.println("!!!!!!!!!!!!!!!!!!! === ProductController.searchWithFacets === !!!!!!!!!!!!!!!!!!!");
            // System.out.println("Received params - brands: " + brands + ", categories: " + categories);
            // System.out.println("Price range - min: " + minPriceCents + ", max: " + maxPriceCents);
            // System.out.println("Pagination - page: " + page + ", size: " + size + ", sortBy: " + sortBy);
            // System.out.println("Pagination - page: " + page + ", size: " + size + ", sortBy: " + sortBy);
            // System.out.println("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            // System.out.println("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            // System.out.println("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");

        Pageable pageable = buildPageable(page, size, sortBy);
        // String searchTerm = (search == null) ? search.trim() : null;
        String searchTerm = (search != null && !search.isBlank()) ? search.trim() : null;
        FacetFilterRequest filters = new FacetFilterRequest(
                searchTerm,
                brands,
                categories,
                minPriceCents,
                maxPriceCents);
        return productService.searchWithFacets(filters, pageable);
    }

    @GetMapping("/suggestions")
    public List<ProductSuggestionDto> suggestions(
            @RequestParam String q,
            @RequestParam(defaultValue = "6") int limit) {
        if (q == null || q.isBlank() || q.trim().length() < 2) {
            return List.of();
        }
        return productService.getSuggestions(q.trim(), Math.min(limit, 10));
    }

    @GetMapping("/{slug}")
    public ProductDto getBySlug(@PathVariable String slug) {
        return productService.getBySlug(slug);
    }

    @GetMapping("/{slug}/recommendations")
    public List<ProductSuggestionDto> getRecommendationsBySlug(
            @PathVariable String slug,
            @RequestParam(defaultValue = "6") int limit) {
        return productService.getRecommendationsBySlug(slug, limit);
    }

    // ---------------------------------------------------------------------------------------


    // // Create
    // @PostMapping
    // @ResponseStatus(HttpStatus.CREATED)
    // public ProductDto create(@Valid @RequestBody CreateProductRequest req) {
    //     return productService.create(req);
    // }

    // // Update (full or partial)
    // @PatchMapping("/{id}")
    // public ProductDto update(@PathVariable Long id, @Valid @RequestBody UpdateProductRequest req) {
    //     return productService.update(id, req);
    // }

    // // Delete
    // @DeleteMapping("/{id}")
    // @ResponseStatus(HttpStatus.NO_CONTENT)
    // public void delete(@PathVariable Long id) {
    //     productService.delete(id);
    // }
    // ---------------------------------------------------------------------------------------

    // Abimeetob pagination jaoks. las jääb siis siia
    private Pageable buildPageable(int page, int size, String sortBy) {
        Sort sort;

        switch (sortBy.toLowerCase()) {
            case "relevance":
                // ID sisssekannete loomise järjestus
                sort = Sort.by(Sort.Direction.ASC, "id");
                break;
            case "price":
                sort = Sort.by(Sort.Direction.ASC, "priceCents");
                break;
            case "price-desc":
                sort = Sort.by(Sort.Direction.DESC, "priceCents");
                break;
            case "rating":
                sort = Sort.by(Sort.Direction.DESC, "averageRating")
                        .and(Sort.by(Sort.Direction.DESC, "ratingCount"));
                break;
            case "rating-desc":
                sort = Sort.by(Sort.Direction.DESC, "averageRating")
                        .and(Sort.by(Sort.Direction.DESC, "ratingCount"));
                break;
            default:
                // Fallback :  
                sort = Sort.by(Sort.Direction.ASC, "id");
                break;
        }

        // return PageRequest.of(sortTT_1, sortS, sortZ);
        // id
        
        return PageRequest.of(page, size, sort);
    }
}




















