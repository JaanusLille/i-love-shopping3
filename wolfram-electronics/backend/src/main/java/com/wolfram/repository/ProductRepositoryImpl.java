package com.wolfram.repository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;

@Repository
public class ProductRepositoryImpl implements ProductRepositoryCustom {

    @PersistenceContext
    private EntityManager entityManager;

    @Override
    public List<Object[]> getBrandFacetsCustom(
            List<String> categorySlugs,
            Integer minPriceCents,
            Integer maxPriceCents,
            String searchTerm) {

        StringBuilder sql = new StringBuilder("""
                    select b.name, b.slug, count(p.id) as count
                    from product p
                    join brand b on p.brand_id = b.id
                    where 1=1
                """);

        List<Object> params = new ArrayList<>();

        // Lisame kategooria tefiltri vaid siis kui list ei ole tühi
        // sest muidu tuleb see sql errrrror
        if (categorySlugs != null && !categorySlugs.isEmpty()) {
            // Use IN clause for H2 compatitibility 
            // works with both H2 and PostgreSQL
            sql.append(" and p.category_id in (select c.id from category c where c.slug in (");
            for (int i = 0; i < categorySlugs.size(); i++) {
                if (i > 0) sql.append(", ");
                sql.append("?");
                params.add(categorySlugs.get(i));
            }
            sql.append("))");
        }

        if (minPriceCents != null) {
            sql.append(" and p.price_cents >= ?");
            params.add(minPriceCents);
        }

        if (maxPriceCents != null) {
            sql.append(" and p.price_cents <= ?");
            params.add(maxPriceCents);
        }

        if (searchTerm != null && !searchTerm.isBlank()) {
            sql.append(" and (lower(p.name) like lower(concat('%', ?, '%'))");
            sql.append(" or (p.description is not null and lower(p.description) like lower(concat('%', ?, '%')))");
            sql.append(" or lower(b.name) like lower(concat('%', ?, '%')))");
            params.add(searchTerm);
            params.add(searchTerm);
            params.add(searchTerm);
        }

        sql.append(" group by b.id, b.name, b.slug order by b.name");

        Query query = entityManager.createNativeQuery(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            query.setParameter(i + 1, params.get(i));
        }

        @SuppressWarnings("unchecked")
        List<Object[]> results = query.getResultList();
        return results;
    }

    @Override
    public List<Object[]> getCategoryFacetsCustom(
            List<String> brandSlugs,
            Integer minPriceCents,
            Integer maxPriceCents,
            String searchTerm) {

        StringBuilder sql = new StringBuilder("""
                    select c.name, c.slug, count(p.id) as count
                    from product p
                    join category c on p.category_id = c.id
                    left join brand b on p.brand_id = b.id
                    where 1=1
                """);

        List<Object> params = new ArrayList<>();

        if (brandSlugs != null && !brandSlugs.isEmpty()) {
            sql.append(" and p.brand_id in (select b2.id from brand b2 where b2.slug in (");
            for (int i = 0; i < brandSlugs.size(); i++) {
                if (i > 0) sql.append(", ");
                sql.append("?");
                params.add(brandSlugs.get(i));
            }
            sql.append("))");
        }

        if (minPriceCents != null) {
            sql.append(" and p.price_cents >= ?");
            params.add(minPriceCents);
        }

        if (maxPriceCents != null) {
            sql.append(" and p.price_cents <= ?");
            params.add(maxPriceCents);
        }

        if (searchTerm != null && !searchTerm.isBlank()) {
            sql.append(" and (lower(p.name) like lower(concat('%', ?, '%'))");
            sql.append(" or (p.description is not null and lower(p.description) like lower(concat('%', ?, '%')))");
            sql.append(" or (b.id is not null and lower(b.name) like lower(concat('%', ?, '%'))))");
            params.add(searchTerm);
            params.add(searchTerm);
            params.add(searchTerm);
        }

        sql.append(" group by c.id, c.name, c.slug order by c.name");

        Query query = entityManager.createNativeQuery(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            query.setParameter(i + 1, params.get(i));
        }

        @SuppressWarnings("unchecked")
        List<Object[]> results = query.getResultList();
        return results;
    }

    @Override
    public Object[] getPriceRangeCustom(
            List<String> brandSlugs,
            List<String> categorySlugs,
            Integer minPriceCents,
            Integer maxPriceCents,
            String searchTerm) {

        StringBuilder sql = new StringBuilder("""
                    select min(p.price_cents), max(p.price_cents)
                    from product p
                    left join brand b on p.brand_id = b.id
                    where 1=1
                """);

        List<Object> params = new ArrayList<>();

        // Kui list pole tühi, lisame brändi: 

        // 
        if (brandSlugs != null && !brandSlugs.isEmpty()) {
            sql.append(" and p.brand_id in (select b2.id from brand b2 where b2.slug in (");
            for (int i = 0; i < brandSlugs.size(); i++) {
                if (i > 0) sql.append(", ");
                sql.append("?");
                params.add(brandSlugs.get(i));
            }
            sql.append("))");
        }

        // Lisame kategooriate filtri vaid siis kui list ei ole tühi: 
        if (categorySlugs != null && !categorySlugs.isEmpty()) {
            sql.append(" and p.category_id in (select c.id from category c where c.slug in (");
            for (int i = 0; i < categorySlugs.size(); i++) {
                if (i > 0) sql.append(", ");
                sql.append("?");
                params.add(categorySlugs.get(i));
            }
            sql.append("))");
        }

        if (minPriceCents != null) {
            sql.append(" and p.price_cents >= ?");
            params.add(minPriceCents);
        }

        if (maxPriceCents != null) {
            sql.append(" and p.price_cents <= ?");
            params.add(maxPriceCents);
        }

        if (searchTerm != null && !searchTerm.isBlank()) {
            sql.append(" and (lower(p.name) like lower(concat('%', ?, '%'))");
            sql.append(" or (p.description is not null and lower(p.description) like lower(concat('%', ?, '%')))");
            sql.append(" or (b.id is not null and lower(b.name) like lower(concat('%', ?, '%'))))");
            params.add(searchTerm);
            params.add(searchTerm);
            params.add(searchTerm);
        }

        Query query = entityManager.createNativeQuery(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            query.setParameter(i + 1, params.get(i));
        }

        return (Object[]) query.getSingleResult();
    }
}
