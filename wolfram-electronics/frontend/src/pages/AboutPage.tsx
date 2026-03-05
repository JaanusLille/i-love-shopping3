// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
import React from "react";
// import "./wolframStyleXXX.css";
import "./AboutPage.css";

const AboutPage: React.FC = () => {
    return (
        <main className="about-page">
            <div className="about-container">
                <header className="about-hero">
                    <h1>About Wolfram Electronics</h1>
                    <p>
                        Wolfram Electronics is an Estonia-based technology store focused on reliable
                        electronics, practical service, and a smooth shopping experience.
                    </p>
                </header>

                <section className="about-section">
                    <h2>Company Information</h2>
                    <div className="about-grid">
                        <article className="about-card">
                            <h3>Who we are</h3>
                            <p>
                                We offer carefully selected laptops, monitors, desktops, and accessories
                                for home users, students, and professionals.
                            </p>
                        </article>
                        <article className="about-card">
                            <h3>What we do</h3>
                            <p>
                                We combine product quality, fair pricing, and responsive support so
                                customers can buy technology with confidence.
                            </p>
                        </article>
                    </div>
                </section>

                <section className="about-section">
                    <h2>Our Mission</h2>
                    <p className="about-mission">
                        Our mission is to make trusted technology accessible by delivering dependable
                        products, transparent communication, and excellent customer support from first
                        click to final delivery.
                    </p>
                </section>

                <section className="about-section">
                    <h2>Our Team</h2>
                    <div className="team-grid">
                        <article className="team-card">
                            <h3>Customer Support Team</h3>
                            <p>Helps customers with order questions, returns, and account issues.</p>
                        </article>
                        <article className="team-card">
                            <h3>Product Team</h3>
                            <p>Builds and manages a clear, accurate catalog with up-to-date details.</p>
                        </article>
                        <article className="team-card">
                            <h3>Operations Team</h3>
                            <p>Coordinates processing, packaging, and delivery for reliable fulfillment.</p>
                        </article>
                    </div>
                </section>

                <section className="about-section">
                    <h2>Follow Us</h2>
                    <div className="social-links">
                        <a href="https://www.facebook.com" target="_blank" rel="noreferrer" aria-label="Wolfram Electronics on Facebook">Facebook</a>
                        <a href="https://www.instagram.com" target="_blank" rel="noreferrer" aria-label="Wolfram Electronics on Instagram">Instagram</a>
                        <a href="https://www.linkedin.com" target="_blank" rel="noreferrer" aria-label="Wolfram Electronics on LinkedIn">LinkedIn</a>
                        <a href="https://x.com" target="_blank" rel="noreferrer" aria-label="Wolfram Electronics on X">X</a>
                    </div>
                </section>
            </div>
        </main>
    );
};

export default AboutPage;
