import fs from "node:fs/promises";
import path from "node:path";

const siteUrl = (process.env.SITE_URL ?? "https://wolfram-electronics.com").replace(/\/+$/, "");
const rootDir = process.cwd();
const publicDir = path.join(rootDir, "public");
const outputFile = path.join(publicDir, "sitemap.xml");
const now = new Date().toISOString();

// Public, indexable frontend routes.
const routes = [
  "/",
  "/products",
  "/desktops",
  "/monitors",
  "/laptops",
  "/contact",
  "/about",
  "/cart",
  "/checkout",
  "/login",
  "/forgot-password",
  "/reset-password",
];

const escapeXml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

const sitemapEntries = routes
  .map((route) => {
    const location = route === "/" ? siteUrl : `${siteUrl}${route}`;
    return `  <url>
    <loc>${escapeXml(location)}</loc>
    <lastmod>${now}</lastmod>
  </url>`;
  })
  .join("\n");

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries}
</urlset>
`;

await fs.mkdir(publicDir, { recursive: true });
await fs.writeFile(outputFile, sitemapXml, "utf8");
console.log(`Sitemap generated: ${outputFile}`);
