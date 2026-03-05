// Wolfram Electronics
// www.wolfram-electronics.ee
import React from "react";
import { useNavigate } from "react-router-dom";
import "./NotFoundPage.css";

const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <main className="not-found-page">
      <section className="not-found-card" aria-live="polite">
        <p className="not-found-code">404</p>
        <h1>Page not found</h1>
        <p className="not-found-message">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="not-found-actions">
          <button type="button" className="not-found-primary" onClick={() => navigate("/")}>
            Go to homepage
          </button>
          <button type="button" className="not-found-secondary" onClick={() => navigate("/products")}>
            Browse products
          </button>
        </div>
      </section>
    </main>
  );
};

export default NotFoundPage;

