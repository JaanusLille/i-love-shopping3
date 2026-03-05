import http from "k6/http";
import { check, fail } from "k6";

const API_BASE_URL = __ENV.API_BASE_URL || "http://host.docker.internal:8080/api";
const STAFF_JWT = __ENV.STAFF_JWT || "";
const VUS = Number(__ENV.VUS || 10);
const DURATION = __ENV.DURATION || "45s";

if (!STAFF_JWT) {
  fail("Missing STAFF_JWT environment variable for staff endpoint test.");
}

export const options = {
  scenarios: {
    steady_staff_orders: {
      executor: "constant-vus",
      vus: VUS,
      duration: DURATION,
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<2500"],
  },
};

const params = {
  headers: {
    Authorization: `Bearer ${STAFF_JWT}`,
  },
};

export default function () {
  const res = http.get(`${API_BASE_URL}/admin/orders`, params);
  check(res, {
    "status is 200": (r) => r.status === 200,
  });
}