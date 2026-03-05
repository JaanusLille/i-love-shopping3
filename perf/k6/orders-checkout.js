import http from "k6/http";
import { check } from "k6";
import exec from "k6/execution";

const API_BASE_URL = __ENV.API_BASE_URL || "http://host.docker.internal:8080/api";

const VUS = Number(__ENV.VUS || 1);
const ITERATIONS = Number(__ENV.ITERATIONS || 1);

const CHECKOUT_ORDER_ID = __ENV.CHECKOUT_ORDER_ID || "";
const CHECKOUT_ORDER_IDS = (__ENV.CHECKOUT_ORDER_IDS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const FIRST_NAME = __ENV.CHECKOUT_FIRST_NAME || "Perf";
const LAST_NAME = __ENV.CHECKOUT_LAST_NAME || "Tester";
const EMAIL = __ENV.CHECKOUT_EMAIL || "perf.tester@example.com";
const PHONE = __ENV.CHECKOUT_PHONE || "+3725000000";

const DELIVERY_METHOD = __ENV.CHECKOUT_DELIVERY_METHOD || "COURIER";
const ADDRESS = __ENV.CHECKOUT_ADDRESS || "Narva mnt 1";
const POSTAL_INDEX = __ENV.CHECKOUT_POSTAL_INDEX || "10111";
const PARCEL_MACHINE = __ENV.CHECKOUT_PARCEL_MACHINE || "";

const ORDER_IDS = CHECKOUT_ORDER_IDS.length > 0
  ? CHECKOUT_ORDER_IDS
  : (CHECKOUT_ORDER_ID ? [CHECKOUT_ORDER_ID] : []);

if (ORDER_IDS.length === 0) {
  throw new Error(
    "Missing checkout order id. Set CHECKOUT_ORDER_ID or CHECKOUT_ORDER_IDS."
  );
}

http.setResponseCallback(
  http.expectedStatuses(201, 400, 404, 409, 500)
);

export const options = {
  scenarios: {
    checkout_creation: {
      executor: "per-vu-iterations",
      vus: VUS,
      iterations: ITERATIONS,
      maxDuration: "2m",
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<3000"],
    http_req_failed: ["rate<0.50"],
  },
};

function pickOrderId() {
  const vuId = exec.vu.idInTest; 
  const idx = (vuId - 1) % ORDER_IDS.length;
  return Number(ORDER_IDS[idx]);
}

export default function () {
  const orderId = pickOrderId();

  const body = JSON.stringify({
    orderId,
    firstName: FIRST_NAME,
    lastName: LAST_NAME,
    email: EMAIL,
    phone: PHONE,
    address: DELIVERY_METHOD === "COURIER" ? ADDRESS : null,
    postalIndex: DELIVERY_METHOD === "COURIER" ? POSTAL_INDEX : null,
    deliveryMethod: DELIVERY_METHOD,
    parcelMachine: DELIVERY_METHOD === "PARCEL_MACHINE" ? PARCEL_MACHINE : null,
  });

  const res = http.post(`${API_BASE_URL}/orders/checkout`, body, {
    headers: { "Content-Type": "application/json" },
  });

  check(res, {
    "status is one of expected checkout outcomes": (r) =>
      r.status === 201 || r.status === 400 || r.status === 404 || r.status === 409 || r.status === 500,
  });
}
