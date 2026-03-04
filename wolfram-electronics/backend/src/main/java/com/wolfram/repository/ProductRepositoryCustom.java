package com.wolfram.repository;

import java.util.List;

public interface ProductRepositoryCustom {

    List<Object[]> getBrandFacetsCustom(
            List<String> categorySlugs,
            Integer minPriceCents,
            Integer maxPriceCents,
            String searchTerm);

    List<Object[]> getCategoryFacetsCustom(
            List<String> brandSlugs,
            Integer minPriceCents,
            Integer maxPriceCents,
            String searchTerm);

    Object[] getPriceRangeCustom(
            List<String> brandSlugs,
            List<String> categorySlugs,
            Integer minPriceCents,
            Integer maxPriceCents,
            String searchTerm);
}





//         Object[] getPriceRange(
//                         List<String> brandS,
//                         List<String> category,
//                         Integer minPriceCents,
//                         Integer maxPriceCents);
// }