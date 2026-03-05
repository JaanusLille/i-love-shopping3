// Wolfram Electronics
// www.wolfram-electronics.ee
import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { buildApiUrl } from "../utils/apiConfig";
import "./HomePage.css";

interface ServerImage {
  url: string;
  alt: string;
  sortOrder: number;
}

interface ServerProduct {
  id: number;
  name: string;
  slug: string;
  priceCents: number;
  currency: string;
  images?: ServerImage[];
}

interface FeaturedProduct {
  id: number;
  name: string;
  slug: string;
  price: number;
  currency: string;
  imageUrl: string | null;
  imageAlt: string;
}

interface CollectionDefinition {
  key: string;
  title: string;
  subtitle: string;
  productNames: string[];
}

        // const data = await response.json();
        // const products: ServerProduct[] = Array.isArray(data?.content) ? data.content : [];
        // const mapped: FeaturedProduct[] = products.map((product) => {
        //   const firstImage = product.images && product.images.length > 0 ? product.images[0] : undefined;

    //         productNames: [
    //   "Lenovo IdeaPad 5",
    //   "ASUS VivoBook 15",
    //   "Dell Inspiron 14",
    //   "Logitech K380 Keyboard",
    //   "USB-C Hub 6-in-1",
    // ],




// Kollektsioonid on põhimõttttteliselt hardcode-itid
const COLLECTION_DEFINITIONS: CollectionDefinition[] = [
  {
    key: "work-study",
    title: "Work & Study Essentials",
    subtitle: "Reliable devices and accessories for everyday productivity.",
    productNames: [
      "Lenovo IdeaPad 5",
      "ASUS VivoBook 15",
      "Dell Inspiron 14",
      "Logitech K380 Keyboard",
      "USB-C Hub 6-in-1",
    ],
  },
  {
    key: "gaming-setup",
    title: "Gaming Setup",
    subtitle: "Performance picks for smooth gameplay and immersive visuals.",
    productNames: [
      "Gaming Desktop",
      "27\" IPS Monitor",
      "MSI Gaming GF63",
      "Lenovo Legion 5",
      "Acer Nitro 5",
    ],
  },
  {
    key: "premium-picks",
    title: "Premium Picks",
    subtitle: "High-end choices for professional and enthusiast use.",
    productNames: [
      "Apple MacBook Pro 14",
      "Microsoft Surface Laptop 5",
      "Lenovo ThinkPad E14",
      "Logitech MX Master 3S",
      "Laptop Sleeve 14\"",
    ],
  },
];








const W1 = (price: number, currency: string) => `${price.toFixed(2)} ${currency}`;

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [featuredProducts, setFeaturedProducts] = useState<FeaturedProduct[]>([]);
  const [collectionProducts, setCollectionProducts] = useState<Record<string, FeaturedProduct[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const FFF2 = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await fetch(
          buildApiUrl("products?page=0&size=240&sortBy=relevance")
        );
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json();
        const products: ServerProduct[] = Array.isArray(data?.content) ? data.content : [];
        const mapped: FeaturedProduct[] = products.map((product) => {
          const firstImage = product.images && product.images.length > 0 ? product.images[0] : undefined;
          return {
            id: product.id,
            name: product.name,
            slug: product.slug,
            price: product.priceCents / 100,
            currency: product.currency ?? "EUR",
            imageUrl: firstImage?.url ?? null,
            imageAlt: firstImage?.alt ?? product.name,
          };
        });





        setFeaturedProducts(mapped.slice(0, 12));

        const productsByName = new Map(mapped.map((product) => [product.name, product]));
        const nextCollectionProducts: Record<string, FeaturedProduct[]> = {};
        COLLECTION_DEFINITIONS.forEach((collection) => {
          nextCollectionProducts[collection.key] = collection.productNames
            .map((productName) => productsByName.get(productName))
            .filter((product): product is FeaturedProduct => Boolean(product));
        });
        setCollectionProducts(nextCollectionProducts);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Unknown error";
        setError(message);
      } finally {
        setIsLoading(false);
      }
    };

    FFF2();
  }, []);










  return (




    <main className="home-page">
      <section className="home-hero">
        <div className="home-hero-content">
          <h1>Power your setup with confidence</h1>
          <p>
            Discover reliable electronics for work, gaming, and everyday life.
          </p>
          <div className="home-hero-actions">
            <Link to="/products" className="home-primary-cta">Shop All Products</Link>
            <Link to="/best-deals" className="home-secondary-cta">View Best Deals</Link>
          </div>
        </div>
      </section>












      <section className="home-section">
        <span className="home-featured-label">Our featured products: </span>
        <div className="home-section-header">
          <h2>Featured Products</h2>
          <Link to="/products" className="home-section-link">See all</Link>
        </div>

        {isLoading && <p className="home-status">Loading featured products...</p>}
        {error && <p className="home-status home-error">Could not load featured products: {error}</p>}

        {!isLoading && !error && (
          <div className="home-featured-grid">
            {featuredProducts.map((product) => (
              <article
                key={product.id}
                className="home-product-card"
                onClick={() => navigate(`/products/${product.slug}`)}
              >
                <div className="home-product-image-wrap">
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.imageAlt} className="home-product-image" />
                  ) : (
                    <div className="home-product-no-image">No image</div>
                  )}
                </div>
                <div className="home-product-body">
                  <h3>{product.name}</h3>
                  <p>{W1(product.price, product.currency)}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>







      <section className="home-section">
        <span className="home-featured-label">Our collections: </span>
        <div className="home-section-header">
          <h2>Shop by Collection</h2>
        </div>







        {isLoading && <p className="home-status">Loading collections...</p>}
        {error && <p className="home-status home-error">Could not load collections: {error}</p>}




        {!isLoading && !error && (
          <div className="home-collection-sections">
            {COLLECTION_DEFINITIONS.map((collection) => (
              <section key={collection.key} className="home-collection-section">
                <div className="home-collection-heading">
                  <div>
                    <h3>{collection.title}</h3>
                    <p>{collection.subtitle}</p>
                  </div>
                </div>










                <div className="home-featured-grid">
                  {(collectionProducts[collection.key] ?? []).map((product) => (
                    <article
                      key={product.id}
                      className="home-product-card"
                      onClick={() => navigate(`/products/${product.slug}`)}
                    >
                      <div className="home-product-image-wrap">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.imageAlt} className="home-product-image" />
                        ) : (
                          <div className="home-product-no-image">No image</div>
                        )}
                      </div>
                      <div className="home-product-body">
                        <h3>{product.name}</h3>
                        <p>{W1(product.price, product.currency)}</p>
                      </div>
                    </article>


                  ))}
                </div>



              </section>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};

export default HomePage;

