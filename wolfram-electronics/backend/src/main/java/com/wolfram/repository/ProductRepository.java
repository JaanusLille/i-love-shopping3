package com.wolfram.repository;

import com.wolfram.model.Product;

import org.springframework.lang.NonNull;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductRepository
        extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product>, ProductRepositoryCustom {

    // Lightweight list page: fetch brand and category to avoid LazyInitialization
    // when mapping summaries
    @Override
    @EntityGraph(attributePaths = { "brand", "category", "laptop", "monitor", "desktop", "images" })
    @NonNull
    Page<Product> findAll(Pageable pageable);

    @EntityGraph(attributePaths = { "brand", "category", "laptop", "monitor", "desktop", "images" })
    Page<Product> findByCategory_Slug(String slug, Pageable pageable);

    // Detail view with everything (images + brand + category + laptop + monitor +
    // desktop)
    @Query("""
              select p from Product p
                left join fetch p.brand
                left join fetch p.category
                left join fetch p.laptop
                left join fetch p.monitor
                left join fetch p.desktop
                left join fetch p.images imgs
              where p.id = :id
            """)
    Optional<Product> findWithAllById(@Param("id") Long id);

    @Query("""
              select p from Product p
                left join fetch p.brand
                left join fetch p.category
                left join fetch p.laptop
                left join fetch p.monitor
                left join fetch p.desktop
                left join fetch p.images imgs
              where p.slug = :slug
            """)
    Optional<Product> findWithAllBySlug(@Param("slug") String slug);

    Optional<Product> findBySku(String sku);

    // Pessimistic locking for inventory reservation
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Product p WHERE p.id = :id")
    Optional<Product> findByIdWithLock(@Param("id") Long id);

    // method to find products with filters:
    // Implement entitygraph also
    // searchTerm: optional text search in product name, description, and brand name (case-insensitive)
    @EntityGraph(attributePaths = { "brand", "category", "laptop", "monitor", "desktop", "images" })
    @Query("""
              select p from Product p
              where (:brandSlugs is null or p.brand.slug in :brandSlugs)
              and (:categorySlugs is null or p.category.slug in :categorySlugs)
              and (:minPriceCents is null or p.priceCents >= :minPriceCents)
              and (:maxPriceCents is null or p.priceCents <= :maxPriceCents)
              and (:searchTerm is null or :searchTerm = '' or
                lower(p.name) like lower(concat(concat('%', :searchTerm), '%'))
                or (p.description is not null and lower(p.description) like lower(concat(concat('%', :searchTerm), '%')))
                or (p.brand is not null and lower(p.brand.name) like lower(concat(concat('%', :searchTerm), '%'))))
            """)
    Page<Product> findWithFilters(
            @Param("brandSlugs") List<String> brandSlugs,
            @Param("categorySlugs") List<String> categorySlugs,
            @Param("minPriceCents") Integer minPriceCents,
            @Param("maxPriceCents") Integer maxPriceCents,
            @Param("searchTerm") String searchTerm,
            Pageable pageable);

    // Get brand facets for filter:
    // !!!! EMPTY LIST = NO FILTER !!!!
    @Query(value = """
              select b.name, b.slug, count(p.id) as count
              from product p
              join brand b on p.brand_id = b.id
              where (
                  array_length(:categorySlugs, 1) is null
                  or array_length(:categorySlugs, 1) = 0
                  or p.category_id in (select c.id from category c where c.slug = any(:categorySlugs))
              )
              and (:minPriceCents is null or p.price_cents >= :minPriceCents)
              and (:maxPriceCents is null or p.price_cents <= :maxPriceCents)
              group by b.id, b.name, b.slug
              order by b.name
            """, nativeQuery = true)
    List<Object[]> getBrandFacets(
            @Param("categorySlugs") List<String> categorySlugs,
            @Param("minPriceCents") Integer minPriceCents,
            @Param("maxPriceCents") Integer maxPriceCents);

            // Kategooriate filter: 
    @Query(value = """
              select c.name, c.slug, count(p.id) as count
              from product p
              join category c on p.category_id = c.id
              where (
                  array_length(:brandSlugs, 1) is null
                  or array_length(:brandSlugs, 1) = 0
                  or p.brand_id in (select b.id from brand b where b.slug = any(:brandSlugs))
              )
              and (:minPriceCents is null or p.price_cents >= :minPriceCents)
              and (:maxPriceCents is null or p.price_cents <= :maxPriceCents)
              group by c.id, c.name, c.slug
              order by c.name
            """, nativeQuery = true)
    List<Object[]> getCategoryFacets(
            @Param("brandSlugs") List<String> brandSlugs,
            @Param("minPriceCents") Integer minPriceCents,
            @Param("maxPriceCents") Integer maxPriceCents);

    // See tegeleb kiire otsinguga
    // s.t. pakub välja tooteid algstähtede järgi
    @EntityGraph(attributePaths = { "brand", "category", "images" })
    @Query("""
              select p from Product p
              where lower(p.name) like lower(concat('%', :term, '%'))
                 or (p.brand is not null and lower(p.brand.name) like lower(concat('%', :term, '%')))
              order by p.name asc
            """)
    List<Product> findSuggestions(@Param("term") String term, Pageable pageable);

    @EntityGraph(attributePaths = { "brand", "category", "images" })
    @Query("""
              select p from Product p
              where p.id <> :productId
                and p.stock > coalesce(p.reservedStock, 0)
            """)
    List<Product> findRecommendationPool(
            @Param("productId") Long productId,
            Pageable pageable);

    // Oki. See leiab hinnavahemiku:
    @Query(value = """
              select min(p.price_cents), max(p.price_cents)
              from product p
              where (
                  array_length(:brandSlugs, 1) is null
                  or array_length(:brandSlugs, 1) = 0
                  or p.brand_id in (select b.id from brand b where b.slug = any(:brandSlugs))
              )
              and (
                  array_length(:categorySlugs, 1) is null
                  or array_length(:categorySlugs, 1) = 0
                  or p.category_id in (select c.id from category c where c.slug = any(:categorySlugs))
              )
              and (:minPriceCents is null or p.price_cents >= :minPriceCents)
              and (:maxPriceCents is null or p.price_cents <= :maxPriceCents)
            """, nativeQuery = true)
    Object[] getPriceRange(
            @Param("brandSlugs") List<String> brandSlugs,
            @Param("categorySlugs") List<String> categorySlugs,
            @Param("minPriceCents") Integer minPriceCents,
            @Param("maxPriceCents") Integer maxPriceCents);
}

// peaaegu
// Lisa sql. 