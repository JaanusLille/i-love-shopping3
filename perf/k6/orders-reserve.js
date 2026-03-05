import http from "k6/http";
import { check } from "k6";

const API_BASE_URL = __ENV.API_BASE_URL || "http://host.docker.internal:8080/api";
const VUS = Number(__ENV.VUS || 10);
const DURATION = __ENV.DURATION || "45s";

const RESERVE_PRODUCT_ID = Number(__ENV.RESERVE_PRODUCT_ID || 1);
const RESERVE_QUANTITY = Number(__ENV.RESERVE_QUANTITY || 1);
const RESERVE_PRICE_CENTS = Number(__ENV.RESERVE_PRICE_CENTS || 69900);
const RESERVE_CURRENCY = __ENV.RESERVE_CURRENCY || "EUR";

export const options = {
  scenarios: {
    steady_reserve: {
      executor: "constant-vus",
      vus: VUS,
      duration: DURATION,
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.10"],
    http_req_duration: ["p(95)<2000"],
  },
};

http.setResponseCallback(
  http.expectedStatuses(200, 201, 400, 409)
);

const payload = JSON.stringify({
  items: [
    {
      productId: RESERVE_PRODUCT_ID,
      quantity: RESERVE_QUANTITY,
      priceCents: RESERVE_PRICE_CENTS,
      currency: RESERVE_CURRENCY,
    },
  ],
});

const params = {
  headers: {
    "Content-Type": "application/json",
  },
};

export default function () {
  const res = http.post(`${API_BASE_URL}/orders/reserve`, payload, params);
  check(res, {
    "status is 201 or 200 or 409": (r) => r.status === 201 || r.status === 200 || r.status === 409,
  });
}
