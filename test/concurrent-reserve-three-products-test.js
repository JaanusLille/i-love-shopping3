//  This will test the following scenario: 
// What happend when several users reserve, and try to buy, the same product, and there is only one product in stock. 
// Product with  productId 76 has only 1 product in stock

const fetch = require("node-fetch");

const API_BASE = process.env.API_URL || "http://localhost:8080/api";

const reserveItemsClient1 = [
  { productId: 1, quantity: 1, priceCents: 69900, currency: "EUR" },
  { productId: 2, quantity: 1, priceCents: 59900, currency: "EUR" },
  { productId: 76, quantity: 1, priceCents: 64900, currency: "EUR" },
];

const reserveItemsClient2 = [
  { productId: 1, quantity: 1, priceCents: 69900, currency: "EUR" },
  { productId: 2, quantity: 1, priceCents: 59900, currency: "EUR" },
  { productId: 76, quantity: 1, priceCents: 64900, currency: "EUR" },
];

function summarizeReserve(label, status, data) {
  console.log(`\n===== ${label} (reserve) =====`);
  console.log(`HTTP status: ${status}`);

  if (status >= 400) {
    console.log("Result: ERROR – reserve failed (e.g. all items unavailable).");
    console.log("Message:", data.message || JSON.stringify(data));
    return;
  }

  const unavailable = Array.isArray(data.unavailableItems) ? data.unavailableItems : [];
  if (unavailable.length === 0) {
    console.log("Result: SUCCESS – reserved with ALL 3 items. orderId:", data.orderId);
    return;
  }
  console.log(
    "Result: PARTIAL – some items unavailable, rest reserved. orderId:",
    data.orderId
  );
  console.log("Unavailable items:");
  for (const item of unavailable) {
    console.log(
      `- ${item.productName} (requested: ${item.requestedQuantity}, available: ${item.availableQuantity})`
    );
  }
}

async function run() {
  const [res1, res2] = await Promise.all([
    fetch(`${API_BASE}/orders/reserve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: reserveItemsClient1 }),
    }),
    fetch(`${API_BASE}/orders/reserve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: reserveItemsClient2 }),
    }),
  ]);

  console.log("Client 1 reserve status:", res1.status);
  console.log("Client 2 reserve status:", res2.status);

  const data1 = await res1.json().catch(() => ({}));
  const data2 = await res2.json().catch(() => ({}));

  summarizeReserve("CLIENT 1", res1.status, data1);
  summarizeReserve("CLIENT 2", res2.status, data2);

  console.log("\nRaw JSON responses (for debugging):");
  console.log("Client 1 response:", JSON.stringify(data1, null, 2));
  console.log("Client 2 response:", JSON.stringify(data2, null, 2));
}

run().catch(console.error);
