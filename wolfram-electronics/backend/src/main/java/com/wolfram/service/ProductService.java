package com.wolfram.service;

import com.wolfram.dto.ProductDto;
import com.wolfram.dto.ProductSuggestionDto;
import com.wolfram.dto.request.CreateProductRequest;
import com.wolfram.dto.request.UpdateProductRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

//  filter otsing: 
import com.wolfram.dto.FacetedSearchResponse;
import com.wolfram.dto.FacetFilterRequest;

import java.util.List;
public interface ProductService {
  ProductDto create(CreateProductRequest req);
  ProductDto get(Long id);
  ProductDto getBySlug(String slug);
  Page<ProductDto> list(Pageable pageable);
  Page<ProductDto> listByCategorySlug(String slug, Pageable pageable);
  FacetedSearchResponse searchWithFacets(FacetFilterRequest filters, Pageable pageable);
  List<ProductSuggestionDto> getSuggestions(String term, int limit);
  List<ProductSuggestionDto> getRecommendationsBySlug(String slug, int limit);
  ProductDto update(Long id, UpdateProductRequest req);
  void delete(Long id);
}
