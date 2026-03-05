import http from "k6/http";
import { check } from "k6";

const API_BASE_URL = __ENV.API_BASE_URL || "http://host.docker.internal:8080/api";
const VUS = Number(__ENV.VUS || 20);
const DURATION = __ENV.DURATION || "60s";
const SEARCH_QUERY = __ENV.SEARCH_QUERY || "laptop";

export const options = {
  scenarios: {
    steady_search: {
      executor: "constant-vus",
      vus: VUS,
      duration: DURATION,
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<1500"],
  },
};

export default function () {
  const url = `${API_BASE_URL}/products/search?search=${encodeURIComponent(
    SEARCH_QUERY
  )}&page=0&size=12&sortBy=relevance`;

  const res = http.get(url);
  check(res, {
    "status is 200": (r) => r.status === 200,
  });
}