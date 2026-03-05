package com.wolfram.repository;

import com.wolfram.model.ProductImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductImageRepository extends JpaRepository<ProductImage, Long> {

    @Modifying
    @Query("UPDATE ProductImage pi SET pi.url = :newUrl WHERE pi.url = :oldUrl")
    int updateUrlByOldUrl(@Param("oldUrl") String oldUrl, @Param("newUrl") String newUrl);

    @Modifying
    @Query("DELETE FROM ProductImage pi WHERE pi.url = :url")
    int deleteAllByUrl(@Param("url") String url);
}
