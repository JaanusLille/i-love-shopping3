import React from "react";
import { Routes, Route } from "react-router-dom";
import WelcomePage from "./pages/WelcomePage";
import ProductsPage from "./pages/ProductsPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import CartPage from "./pages/CartPage";
import LoginPage from "./pages/LoginPage";
import Header from "./components/Header";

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

const App: React.FC = () => {
  return (
    <div>
      <Header />

      <main>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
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
        </Routes>
      </main>
    </div>
  );
};

export default App;