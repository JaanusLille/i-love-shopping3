import React, { useEffect, useState, useCallback } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import ProductsPage from "./pages/ProductsPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import CartPage from "./pages/CartPage";
import LoginPage from "./pages/LoginPage";
import Header from "./components/Header";
import StaffNavbar from "./components/StaffNavbar";
import DeliveryConfirmationModal from "./components/DeliveryConfirmationModal";
import { useAuth } from "./context/AuthContext";
import { apiClient } from "./utils/apiClient";
import { buildApiUrl } from "./utils/apiConfig";

import DesktopsPage from "./product-category-pages/DesktopsPage";
import MonitorsPage from "./product-category-pages/MonitorsPage";
import LaptopsPage from "./product-category-pages/LaptopsPage";

// forgot password functionality :: 
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import AccountPage from "./pages/AccountPage";
import CheckoutPage from "./pages/CheckoutPage";
import CheckoutSuccessPage from "./pages/CheckoutSuccessPage";
import CheckoutCancelPage from "./pages/CheckoutCancelPage";
import OrderManagementPage from "./pages/OrderManagementPage";
import OrderDetailsPage from "./pages/OrderDetailsPage";
import ContactPage from "./pages/ContactPage";
import AboutPage from "./pages/AboutPage";
import NotFoundPage from "./pages/NotFoundPage";
import HomePage from "./pages/HomePage";

import CustomerManagementPage from "./pages/staff/CustomerManagementPage";
import ProductManagementPage from "./pages/staff/ProductManagementPage";
import StaffOrderManagementPage from "./pages/staff/StaffOrderManagementPage";
import ReviewManagementPage from "./pages/staff/ReviewManagementPage";
import UserManagementPage from "./pages/staff/UserManagementPage";
import PlaceholderPage from "./pages/staff/PlaceholderPage";
import StaffRouteGuard from "./components/StaffRouteGuard";

const DELIVERY_DISMISSED_KEY = "wolfram-delivery-dismissed";
const DELIVERY_DISMISSED_USER_KEY = "wolfram-delivery-dismissed-user-id";
const DELIVERY_CONFIRMATION_POLL_MS = 60_000;
const TITLE_SUFFIX = " | Wolfram Electronics";
const DEFAULT_META_DESCRIPTION =
  "Wolfram Electronics - shop for laptops, monitors, desktops and more at great prices with fast shipping.";
const STAFF_PATHS = {
  users: "/staff/staff-management",
  customers: "/staff/customer-management",
  products: "/staff/product-management",
  orders: "/staff/order-management",
  reviews: "/staff/review-management",
  sales: "/staff/sales-management",
  support: "/staff/support-management",
} as const;

type SeoMeta = {
  title: string;
  description: string;
};

const U7 = (baseTitle: string): string => {
  const combined = `${baseTitle}${TITLE_SUFFIX}`;
  if (combined.length <= 60) {
    return combined;
  }

  const maxBaseLength = Math.max(8, 60 - TITLE_SUFFIX.length - 3);
  const truncatedBase = `${baseTitle.slice(0, maxBaseLength)}...`;
  return `${truncatedBase}${TITLE_SUFFIX}`;
};

const C33 = (slug: string): string =>
  slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const WO = (pathname: string): SeoMeta => {
  if (pathname === "/") {
    return {
      title: U7("Shop Electronics"),
      description:
        "Shop laptops, monitors, desktops and accessories with reliable shipping and secure checkout.",
    };
  }
  if (pathname === "/products") {
    return {
      title: U7("All Products"),
      description:
        "Browse the complete Wolfram Electronics catalog across laptops, monitors and desktops.",
    };
  }
  if (pathname.startsWith("/products/")) {
    const slug = pathname.split("/products/")[1] ?? "";
    const productName = C33(slug) || "Product Details";
    return {
      title: U7(productName),
      description: `View specifications, pricing and availability for ${productName} at Wolfram Electronics.`,
    };
  }
  if (pathname === "/desktops") {
    return {
      title: U7("Desktop Computers"),
      description: "Compare desktop PCs for work, gaming and productivity.",
    };
  }
  if (pathname === "/monitors") {
    return {
      title: U7("Monitors"),
      description: "Find monitors with the right size, resolution and refresh rate for your setup.",
    };
  }
  if (pathname === "/laptops") {
    return {
      title: U7("Laptops"),
      description: "Discover laptops for school, business and high-performance workloads.",
    };
  }
  if (pathname === "/cart") {
    return {
      title: U7("Shopping Cart"),
      description: "Review your selected items before secure checkout.",
    };
  }
  if (pathname === "/checkout") {
    return {
      title: U7("Checkout"),
      description: "Complete your order with secure payment and delivery options.",
    };
  }
  if (pathname === "/checkout/success") {
    return {
      title: U7("Order Confirmed"),
      description: "Your order was placed successfully. Track order details and next steps.",
    };
  }
  if (pathname === "/checkout/cancel") {
    return {
      title: U7("Payment Canceled"),
      description: "Your payment was canceled. Return to checkout to complete your order.",
    };
  }
  if (pathname === "/order-management") {
    return {
      title: U7("My Orders"),
      description: "View and manage your Wolfram Electronics order history.",
    };
  }
  if (pathname.startsWith("/orders/")) {
    return {
      title: U7("Order Details"),
      description: "View detailed information for your Wolfram Electronics order.",
    };
  }
  if (pathname === "/account") {
    return {
      title: U7("My Account"),
      description: "Manage your profile, security settings and account preferences.",
    };
  }
  if (pathname === "/login") {
    return {
      title: U7("Login"),
      description: "Sign in to your Wolfram Electronics account or create a new one.",
    };
  }
  if (pathname === "/forgot-password") {
    return {
      title: U7("Forgot Password"),
      description: "Reset your account password securely.",
    };
  }
  if (pathname === "/reset-password") {
    return {
      title: U7("Reset Password"),
      description: "Create a new password and restore access to your account.",
    };
  }
  if (pathname === "/contact") {
    return {
      title: U7("Contact Support"),
      description: "Contact Wolfram Electronics support for help with orders and products.",
    };
  }
  if (pathname === "/about") {
    return {
      title: U7("About Us"),
      description: "Learn more about Wolfram Electronics and our mission.",
    };
  }
  if (pathname.startsWith("/staff/")) {
    return {
      title: U7("Staff Portal"),
      description: "Manage operations, products, customers and orders in the staff portal.",
    };
  }
  return {
    title: U7("Page Not Found"),
    description: DEFAULT_META_DESCRIPTION,
  };
};

const App: React.FC = () => {
  const { isAuthenticated, accessToken, user } = useAuth();
  const location = useLocation();
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);

  const fetchPendingConfirmations = useCallback(async () => {
    try {
      console.debug("Fetching pending confirmations", {
        userId: user?.id,
        role: user?.role,
      });
      const response = await apiClient(buildApiUrl("orders/pending-confirmation"), {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
      });
      // console.debug("Pending confirmation status:", response.status);
      if (response.ok) {
        const data = await response.json();
        const deliveredOnly = Array.isArray(data)
          ? data.filter((order: any) => order?.status === "DELIVERED")
          : [];
        if (Array.isArray(data) && data.length !== deliveredOnly.length) {
          console.warn("Non-DELIVERED orders returned by API for pending confirmation", {
            userId: user?.id,
            receivedStatuses: data.map((order: any) => order?.status),
          });
        }
        // console.debug("Pending orders count:", deliveredOnly.length);
        if (deliveredOnly.length > 0) {
          const dismissed = sessionStorage.getItem(DELIVERY_DISMISSED_KEY);
          console.debug("Dismissed in current session:", Boolean(dismissed));
          if (!dismissed) {
            setPendingOrders(deliveredOnly);
            setShowDeliveryModal(true);
          }
        } else {
          setPendingOrders([]);
          setShowDeliveryModal(false);
        }
      } else {
        // console.warn("Failed to fetch pending confirmations:", response.status);
      }
    } catch (error) {
      // console.warn("Error while fetching pending confirmations", error);
    }
  }, [user?.id, user?.role, accessToken]);




  useEffect(() => {
    const seoMeta = WO(location.pathname);
    document.title = seoMeta.title;

    let descriptionTag = document.querySelector('meta[name="description"]');
    if (!descriptionTag) {
      descriptionTag = document.createElement("meta");
      descriptionTag.setAttribute("name", "description");
      document.head.appendChild(descriptionTag);
    }
    descriptionTag.setAttribute("content", seoMeta.description);
  }, [location.pathname]);




  useEffect(() => {
    const normalizedRole = user?.role?.toUpperCase();
    const isCustomer = normalizedRole === "CUSTOMER" || normalizedRole === "ROLE_CUSTOMER";

    if (isAuthenticated && accessToken && isCustomer) {
      console.debug("Starting delivered-order polling", {
        userId: user?.id,
        role: user?.role,
        pollMs: DELIVERY_CONFIRMATION_POLL_MS,
      });
      const initialTimer = setTimeout(() => fetchPendingConfirmations(), 1000);
      const pollTimer = setInterval(() => fetchPendingConfirmations(), DELIVERY_CONFIRMATION_POLL_MS);
      return () => {
        clearTimeout(initialTimer);
        clearInterval(pollTimer);
      };
    } else if (!isAuthenticated || !accessToken) {
      setPendingOrders([]);
      setShowDeliveryModal(false);
    } else {
      // console.debug("Skipping delivery confirmation check for non-customer user", {userId: user?.id,role: user?.role,});
    }
  }, [isAuthenticated, accessToken, user, fetchPendingConfirmations]);









  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      sessionStorage.removeItem(DELIVERY_DISMISSED_KEY);
      sessionStorage.removeItem(DELIVERY_DISMISSED_USER_KEY);
      return;
    }

    const currentUserId = String(user.id);
    const dismissedForUser = sessionStorage.getItem(DELIVERY_DISMISSED_USER_KEY);
    if (dismissedForUser !== currentUserId) {
      sessionStorage.removeItem(DELIVERY_DISMISSED_KEY);
      sessionStorage.setItem(DELIVERY_DISMISSED_USER_KEY, currentUserId);
    }
  }, [isAuthenticated, user?.id]);










  const A11 = async (orderId: number) => {
    const response = await apiClient(buildApiUrl(`orders/${orderId}/confirm-delivery`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) {
      throw new Error("Failed to confirm delivery");
    }
  };

  const B22 = () => {
    setShowDeliveryModal(false);
    sessionStorage.setItem(DELIVERY_DISMISSED_KEY, "true");
  };










  return (
    <div>
      <StaffNavbar />
      <Header />

      {showDeliveryModal && pendingOrders.length > 0 && (
        dal
          orders={pendingOrders}
          onConfirm={A11}
          onDismiss={B22}
        />
      )}

      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/checkout/success" element={<CheckoutSuccessPage />} />
          <Route path="/checkout/cancel" element={<CheckoutCancelPage />} />
          <Route path="/order-management" element={<OrderManagementPage />} />
          <Route path="/orders/view" element={<OrderDetailsPage />} />
          <Route path="/orders/:id" element={<OrderDetailsPage />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Add more pages laters */}
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/account" element={<AccountPage />} />

          <Route path="/desktops" element={<DesktopsPage />} />
          <Route path="/monitors" element={<MonitorsPage />} />
          <Route path="/laptops" element={<LaptopsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/about" element={<AboutPage />} />

          <Route path={STAFF_PATHS.users} element={
            <StaffRouteGuard allowedRoles={["ADMIN"]}>
              <UserManagementPage />
            </StaffRouteGuard>
          } />
          <Route path={STAFF_PATHS.customers} element={
            <StaffRouteGuard allowedRoles={["ADMIN", "CUSTOMER_MANAGER"]}>
              <CustomerManagementPage />
            </StaffRouteGuard>
          } />
          <Route path={STAFF_PATHS.products} element={
            <StaffRouteGuard allowedRoles={["ADMIN", "PRODUCT_MANAGER"]}>
              <ProductManagementPage />
            </StaffRouteGuard>
          } />
          <Route path={STAFF_PATHS.orders} element={
            <StaffRouteGuard allowedRoles={["ADMIN", "ORDER_MANAGER"]}>
              <StaffOrderManagementPage />
            </StaffRouteGuard>
          } />
          <Route path={STAFF_PATHS.reviews} element={
            <StaffRouteGuard allowedRoles={["ADMIN", "REVIEW_MANAGER"]}>
              <ReviewManagementPage />
            </StaffRouteGuard>
          } />
          <Route path={STAFF_PATHS.sales} element={
            <StaffRouteGuard allowedRoles={["ADMIN", "SALES"]}>
              <PlaceholderPage title="Sales" />
            </StaffRouteGuard>
          } />
          <Route path={STAFF_PATHS.support} element={
            <StaffRouteGuard allowedRoles={["ADMIN", "SUPPORT"]}>
              <PlaceholderPage title="Support" />
            </StaffRouteGuard>
          } />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
};

export default App;