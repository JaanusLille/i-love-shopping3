import React from "react";
import "./PlaceholderPage.css";

interface PlaceholderPageProps {
    title: string;
}

// console.log("PlaceholderPage.tsx töööötab");



const PlaceholderPage: React.FC<PlaceholderPageProps> = ({ title }) => {
    return (

        <main className="placeholder-page">
            <div className="placeholder-container">

                <div className="placeholder-icon"></div>

                <h1>{title}</h1>
                <p className="placeholder-message">This system has not been implemented yet.</p>
                {/* <p className="placeholder"></p> */}
                {/* Siia ei tüle midage rohkemat peale järjekoidja leht */}
                <p className="placeholder-note">This feature is planned for a future update.</p>

            </div>
        </main>



    );
};

export default PlaceholderPage;
