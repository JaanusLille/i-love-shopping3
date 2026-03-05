// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
// import React from "react";
import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useCart, type CartItem } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../utils/apiClient";
import { buildApiUrl } from "../utils/apiConfig";
import { isNetworkError, NETWORK_ERROR_MESSAGE } from "../utils/networkError";
import { PARCEL_MACHINES } from "../utils/parcelMachines";
import "./CheckoutPage.css";

const CHECKOUT_ORDER_ID_KEY = "wolfram-checkout-order-id";

const formatPrice = (price: number, currency: string) =>
    `${price.toFixed(2)} ${currency}`;

interface CheckoutFormData {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string; 
    // Full normalized address
    postalIndex: string; 
    // sihtnumber from In-ADS
    deliveryMethod: string;
    parcelMachine: string;
    paymentMethod: string;
}

const CheckoutPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { items, getTotalPrice, getTotalItems } = useCart();
    const { user, isAuthenticated } = useAuth();

    // const fromState = (location.state as { orderId?: integer })?.orderId;
    const fromState = (location.state as { orderId?: number })?.orderId;
    const fromStorage = sessionStorage.getItem(CHECKOUT_ORDER_ID_KEY);
    const orderId = fromState ?? (fromStorage != null ? Number(fromStorage) : null);

    const [formData, setFormData] = useState<CheckoutFormData>({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        address: "",
        postalIndex: "",
        deliveryMethod: "",
        parcelMachine: "",
        paymentMethod: "",
    });

    // const [validator, setValidator] = useState(false);
    const [isAddressValid, setIsAddressValid] = useState(false);
    // const [controller, setController] = useState(false);
    const [isInAadressScriptLoaded, setIsInAadressScriptLoaded] = useState(false);

    const [errors, setErrors] = useState<Partial<Record<keyof CheckoutFormData, string>>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentStep, setCurrentStep] = useState(1); 
    const [isContactInfoLocked, setIsContactInfoLocked] = useState(false);
    const [isDeliveryMethodLocked, setIsDeliveryMethodLocked] = useState(false);

    useEffect(() => {
        if (orderId == null) {
            // navigate("/cart", { replace: false });
            navigate("/cart", { replace: true });
        }
    }, [orderId, navigate]);

    useEffect(() => {
        if (formData.deliveryMethod === "courier" && !isDeliveryMethodLocked && !isInAadressScriptLoaded) {
            if (typeof (window as any).InAadress !== "undefined") {
                setIsInAadressScriptLoaded(true);
                return;
            }

            const script = document.createElement('script');
            script.src = 'https://inaadress.maaamet.ee/inaadress/js/inaadress.min.js?d=20220510';
            script.type = 'text/javascript';
            script.async = true;
            
            script.onload = () => {
                console.log("In-ADS script loaded successfully");
                setIsInAadressScriptLoaded(true);
            };

            script.onerror = () => {
                console.error("Failed to load In-ADS script");
                setIsInAadressScriptLoaded(false);
            };

            document.head.appendChild(script);

            return () => {
                if (!script.onload) {
                    document.head.removeChild(script);
                }
            };
        } else if (formData.deliveryMethod !== "courier") {
            setIsAddressValid(false);
            setFormData((prev: CheckoutFormData) => ({
                ...prev,
                address: "",
                postalIndex: "",
            }));
        }
    }, [formData.deliveryMethod, isDeliveryMethodLocked, isInAadressScriptLoaded]);

    useEffect(() => {
        if (formData.deliveryMethod === "courier" && !isDeliveryMethodLocked && isInAadressScriptLoaded) {
            const initInAadress = () => {
                console.log("Checking if InAadress is available...");
                console.log("typeof (window as any).InAadress:", typeof (window as any).InAadress);
                
                if (typeof (window as any).InAadress !== "undefined") {
                    console.log("InAadress is available!");
                    console.log("InAadress object:", (window as any).InAadress);
                    
                    const containerId = "InAadressDiv";
                    const container = document.getElementById(containerId);
                    
                    console.log("Container found:", !!container);
                    console.log("Container ID:", containerId);
                    
                    if (container && !container.hasAttribute("data-inaadress-initialized")) {
                        try {
                            console.log("Creating new InAadress instance with config:", {
                                container: containerId,
                                mode: 3,
                                ihist: "1993",
                                appartment: 0,
                                lang: "et",
                            });

                            const inAadressInstance = new (window as any).InAadress({
                                container: containerId,
                                mode: 3,
                                ihist: "1993",
                                appartment: 0,
                                lang: "et",
                            });

                            console.log("Instance created:", inAadressInstance);
                            console.log("Instance methods:", Object.getOwnPropertyNames(Object.getPrototypeOf(inAadressInstance)));
                            
                            const inputs = container.querySelectorAll("input");
                            console.log("Found input elements:", inputs.length);
                            
                            inputs.forEach((input: HTMLInputElement, index: number) => {
                                console.log(`Input ${index}:`, {
                                    class: input.className,
                                    id: input.id,
                                    type: input.type,
                                    name: input.name,
                                });

                                input.addEventListener("change", (e: Event) => {
                                    console.log("Input change event fired on:", (e.target as HTMLInputElement).className);
                                    extractInAadressData(inAadressInstance, container);
                                });

                                input.addEventListener("input", (e: Event) => {
                                    console.log("Input input event fired on:", (e.target as HTMLInputElement).className);
                                });
                            });

                            container.addEventListener("change", (e: Event) => {
                                console.log("Container change event fired, target:", (e.target as HTMLElement).className);
                                extractInAadressData(inAadressInstance, container);
                            }, true);

                            const originalShowAddress = inAadressInstance.showAddress;
                            if (typeof originalShowAddress === "function") {
                                console.log("Intercepting showAddress method");
                                inAadressInstance.showAddress = function(obj: any, ...args: any[]) {
                                    console.log("showAddress called with object:", obj);
                                    if (obj) {
                                        const address = obj.ipikkaadress || obj.taisaadress || obj.pikkaadress || obj.aadress || "";
                                        const postalIndex = obj.sihtnumber || obj.postalIndex || obj.postal_code || "";
                                        
                                        console.log("Extracted from showAddress:");
                                        console.log("  - Address:", address);
                                        console.log("  - Postal Index (sihtnumber):", postalIndex);
                                        
                                        if (address) {
                                            console.log("Got valid address from showAddress, updating form with address and postal index");
                                            setFormData((prev: CheckoutFormData) => ({
                                                ...prev,
                                                address: address,
                                                postalIndex: postalIndex,
                                            }));
                                            setIsAddressValid(true);
                                        }
                                    }
                                    // Call the original method
                                    return originalShowAddress.apply(this, [obj, ...args]);
                                };
                            }

                            container.setAttribute("data-inaadress-initialized", "true");
                            console.log("InAadress instance initialized successfully");
                        } catch (error) {
                            console.error("Error initializing In-ADS:", error);
                            console.error("Error stack:", (error as any).stack);
                        }
                    } else {
                        console.log("Container already initialized or not found");
                    }
                } else {
                    console.log("InAadress not available yet, retrying...");
                    setTimeout(initInAadress, 100);
                }
            };

            const extractInAadressData = (instance: any, container: HTMLElement) => {
                console.log("Extracting data from In-ADS instance...");
                
                let address = "";
                let postalIndex = "";
                
                console.log("Full instance object keys:", Object.keys(instance));
                console.log("Instance public properties:", {
                    lastAddress: instance.lastAddress,
                    lastSihtnumber: instance.lastSihtnumber,
                    aadress: instance.aadress,
                    sihtnumber: instance.sihtnumber,
                    address: instance.address,
                });
                
                if (instance.lastAddress) {
                    address = instance.lastAddress;
                    postalIndex = instance.lastSihtnumber || instance.sihtnumber || "";
                    console.log("Found address in instance.lastAddress");
                } else if (instance.aadress) {
                    address = instance.aadress;
                    postalIndex = instance.sihtnumber || "";
                    console.log("Found address in instance.aadress");
                } else if (instance.address) {
                    address = instance.address;
                    console.log("Found address in instance.address");
                }
                
                if (!address) {
                    try {
                        if (typeof instance.getDispachObject === "function") {
                            const dispatchObject = instance.getDispachObject();
                            console.log("Dispatch object:", dispatchObject);
                            
                            if (dispatchObject && dispatchObject.aadress) {
                                address = dispatchObject.aadress;
                                postalIndex = dispatchObject.sihtnumber || "";
                                console.log("Found address in dispatch object");
                            }
                        }
                    } catch (error) {
                        console.log("Could not get dispatch object (this is OK):", (error as Error).message);
                    }
                }
                
                if (!address) {
                    const input = container.querySelector("input.inads-input") as HTMLInputElement;
                    if (input) {
                        console.log("Input dataset:", input.dataset);
                        console.log("Input attributes:", {
                            value: input.value,
                            dataAadress: input.getAttribute("data-aadress"),
                            dataSihtnumber: input.getAttribute("data-sihtnumber"),
                        });
                        
                        if (input.dataset.aadress) {
                            address = input.dataset.aadress;
                            postalIndex = input.dataset.sihtnumber || "";
                            console.log("Found address in input data attributes");
                        } else if (input.value && input.value.includes(",")) {
                            address = input.value;
                            console.log("Using input value as address (appears to be full address)");
                        }
                    }
                }
                
                console.log("Final extracted data:", { address, postalIndex });
                
                // if (address.trim()) {
                if (address && address.trim()) {
                    console.log("Address is valid, updating form");
                    setFormData((prev: CheckoutFormData) => ({
                        ...prev,
                        address: address,
                        postalIndex: postalIndex,
                    }));
                    setIsAddressValid(true);
                } else {
                    console.log("Address is empty or invalid");
                    setIsAddressValid(false);
                }
            };
            
            console.log("Starting initialization process...");
            setTimeout(initInAadress, 100);
        }
    }, [formData.deliveryMethod, isDeliveryMethodLocked, isInAadressScriptLoaded]);

    useEffect(() => {
        if (isAuthenticated && user) {
            setFormData((prev: CheckoutFormData) => ({
                ...prev,
                firstName: user.firstName || "",
                lastName: user.lastName || "",
                email: user.email || "",
            }));
        }
    }, [isAuthenticated, user]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData((prev: CheckoutFormData) => ({
            ...prev,
            [name]: value,
        }));
        if (errors[name as keyof CheckoutFormData]) {
            setErrors((prev: Partial<Record<keyof CheckoutFormData, string>>) => ({
                ...prev,
                [name]: undefined,
            }));
        }
    };

    const validateContactInformation = (): Partial<Record<keyof CheckoutFormData, string>> => {
        const newErrors: Partial<Record<keyof CheckoutFormData, string>> = {};

        const firstNameTrimmed = formData.firstName.trim();
        if (!firstNameTrimmed) {
            newErrors.firstName = "First name is required";
        } else if (firstNameTrimmed.length < 2) {
            newErrors.firstName = "First name must be at least 2 characters";
        } else if (firstNameTrimmed.length > 50) {
            newErrors.firstName = "First name must not exceed 50 characters";
        } else if (!/^[A-Za-z\s'-]+$/.test(firstNameTrimmed)) {
            newErrors.firstName = "First name can only contain letters, spaces, hyphens, and apostrofes";
        } else if (/\s{2,}/.test(firstNameTrimmed)) {
            newErrors.firstName = "First name cannot contain multiple consecutive spaces";
        }

        const lastNameTrimmed = formData.lastName.trim();
        if (!lastNameTrimmed) {
            newErrors.lastName = "Last name is required";
        } else if (lastNameTrimmed.length < 2) {
            newErrors.lastName = "Last name must be at least 2 characters";
        } else if (lastNameTrimmed.length > 50) {
            newErrors.lastName = "Last name must not exceed 50 characters";
        } else if (!/^[A-Za-z\s'-]+$/.test(lastNameTrimmed)) {
            newErrors.lastName = "Last name can only contain letters, spaces, hyphens, and apostrofes";
        } else if (/\s{2,}/.test(lastNameTrimmed)) {
            newErrors.lastName = "Last name cannot contain multiple consecutive spaces";
        }
        
        if (!formData.email.trim()) {
            newErrors.email = "Email is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = "Please enter a valid email address";
        }
        
        // Validate phone number
        const phoneTrimmed = formData.phone.trim();
        if (!phoneTrimmed) {
            newErrors.phone = "Phone number is required";
        } else if (!/^[\d\s\-\+\(\)]+$/.test(phoneTrimmed)) {
            newErrors.phone = "Phone number can only contain digits, spaces, hyphens, plus signs, and parentheses";
        } else {
            const digitCount = phoneTrimmed.replace(/\D/g, "").length;
            if (digitCount < 7) {
                newErrors.phone = "Phone number must contain at least 7 digits";
            } else if (digitCount > 15) {
                newErrors.phone = "Phone number cannot exceed 15 digits";
            } else if (phoneTrimmed.length > 20) {
                newErrors.phone = "Phone number must not exceed 20 characters";
            }
        }

        return newErrors;
    };

    const validateForm = (): boolean => {
        const newErrors: Partial<Record<keyof CheckoutFormData, string>> = {};

        const contactErrors = validateContactInformation();
        Object.assign(newErrors, contactErrors);

        if (!formData.deliveryMethod) {
            newErrors.deliveryMethod = "Please select a delivery method";
        } else {
            if (formData.deliveryMethod === "courier") {
                const addressTrimmed = formData.address.trim();
                if (!addressTrimmed) {
                    newErrors.address = "Please select a valid address";
                } else if (!isAddressValid) {
                    newErrors.address = "Please select a valid address from the address selector";
                }
            }
            else if (formData.deliveryMethod === "parcel-machine") {
                if (!formData.parcelMachine) {
                    newErrors.parcelMachine = "Please select a parcel machine";
                }
            }
        }

        if (!formData.paymentMethod) {
            newErrors.paymentMethod = "Please select a payment method";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleForward = () => {
        const contactErrors = validateContactInformation();
        if (Object.keys(contactErrors).length === 0) {
            setErrors({});
            setIsContactInfoLocked(true);
            setCurrentStep(2);
        } else {
            setErrors(contactErrors);
        }
    };

    const handleChangeContactInfo = () => {
        setIsContactInfoLocked(false);
    };

    const validateDeliveryMethod = (): Partial<Record<keyof CheckoutFormData, string>> => {
        const newErrors: Partial<Record<keyof CheckoutFormData, string>> = {};

        if (!formData.deliveryMethod) {
            newErrors.deliveryMethod = "Please select a delivery method";
        }

        if (formData.deliveryMethod === "courier") {
            const addressTrimmed = formData.address.trim();
            if (!addressTrimmed) {
                newErrors.address = "Please select a valid Estonian address";
            } else if (!isAddressValid) {
                newErrors.address = "Please select a valid address from the address selector";
            }
        }

        if (formData.deliveryMethod === "parcel-machine") {
            if (!formData.parcelMachine) {
                newErrors.parcelMachine = "Please select a parcel machine";
            }
        }

        return newErrors;
    };

    const handleForwardFromDelivery = () => {
        const deliveryErrors = validateDeliveryMethod();
        if (Object.keys(deliveryErrors).length === 0) {
            setErrors({});
            // setIsDeliveryMethodOpen(true);
            setIsDeliveryMethodLocked(true);
            setCurrentStep(3);
        } else {
            setErrors(deliveryErrors);
        }
    };

    const handleChangeDeliveryMethod = () => {
        setIsDeliveryMethodLocked(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (orderId == null) return;
        if (!validateForm()) return;

        setIsSubmitting(true);
        try {
            const response = await apiClient(buildApiUrl("orders/checkout"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    orderId,
                    firstName: formData.firstName,
                    lastName: formData.lastName,
                    email: formData.email,
                    phone: formData.phone,
                    address: formData.address || null,
                    postalIndex: formData.postalIndex || null,
                    deliveryMethod: formData.deliveryMethod,
                    parcelMachine: formData.parcelMachine || null,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || "Failed to create checkout session");
            }

            const data = await response.json();
            if (data.sessionId) {
                sessionStorage.setItem("stripe_session_id", data.sessionId);
            }
            if (data.sessionUrl) {
                window.location.href = data.sessionUrl;
            } else {
                throw new Error("No checkout session URL received");
            }
        } catch (error) {
            console.error("Error placing order:", error);
            const message = isNetworkError(error)
                ? NETWORK_ERROR_MESSAGE
                : error instanceof Error
                  ? error.message
                  : "Failed to place order. Please try again.";
            alert(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (orderId == null) {
        return null; 
    }

    const totalPrice = getTotalPrice();
    const totalItems = getTotalItems();
    const currency = items[0]?.currency || "EUR";

    return (
        <main className="checkout-page">
            <div className="checkout-container">
                <div className="checkout-header">
                    <h1>Checkout</h1>
                    <button
                        type="button"
                        className="back-to-cart-button"
                        onClick={() => navigate("/cart")}
                    >
                        ← Back to Cart
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="checkout-form">
                    <div className="checkout-content">
                        <div className="checkout-form-sections">
                            {/* Main Checkout Form - Single Growing Form */}
                            <section className="form-section">
                                {/* Contact Information */}
                                <div className="form-subsection">
                                    <h2>Contact Information</h2>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="firstName">
                                            First Name <span className="required">*</span>
                                        </label>
                                        {isContactInfoLocked ? (
                                            <div className="read-only-value">{formData.firstName}</div>
                                        ) : (
                                            <>
                                                <input
                                                    type="text"
                                                    id="firstName"
                                                    name="firstName"
                                                    value={formData.firstName}
                                                    onChange={handleChange}
                                                    className={errors.firstName ? "error" : ""}
                                                    required
                                                />
                                                {errors.firstName && (
                                                    <span className="error-message">{errors.firstName}</span>
                                                )}
                                            </>
                                        )}
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="lastName">
                                            Last Name <span className="required">*</span>
                                        </label>
                                        {isContactInfoLocked ? (
                                            <div className="read-only-value">{formData.lastName}</div>
                                        ) : (
                                            <>
                                                <input
                                                    type="text"
                                                    id="lastName"
                                                    name="lastName"
                                                    value={formData.lastName}
                                                    onChange={handleChange}
                                                    className={errors.lastName ? "error" : ""}
                                                    required
                                                />
                                                {errors.lastName && (
                                                    <span className="error-message">{errors.lastName}</span>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label htmlFor="email">
                                        Email <span className="required">*</span>
                                    </label>
                                    {isContactInfoLocked ? (
                                        <div className="read-only-value">{formData.email}</div>
                                    ) : (
                                        <>
                                            <input
                                                type="email"
                                                id="email"
                                                name="email"
                                                value={formData.email}
                                                onChange={handleChange}
                                                className={errors.email ? "error" : ""}
                                                required
                                            />
                                            {errors.email && (
                                                <span className="error-message">{errors.email}</span>
                                            )}
                                        </>
                                    )}
                                </div>
                                <div className="form-group">
                                    <label htmlFor="phone">
                                        Phone Number <span className="required">*</span>
                                    </label>
                                    {isContactInfoLocked ? (
                                        <div className="read-only-value">{formData.phone || "-"}</div>
                                    ) : (
                                        <>
                                            <input
                                                type="tel"
                                                id="phone"
                                                name="phone"
                                                value={formData.phone}
                                                onChange={handleChange}
                                                className={errors.phone ? "error" : ""}
                                                placeholder="+1 (555) 123-4567"
                                                required
                                            />
                                            {errors.phone && (
                                                <span className="error-message">{errors.phone}</span>
                                            )}
                                        </>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    className="forward-button"
                                    onClick={isContactInfoLocked ? handleChangeContactInfo : handleForward}
                                >
                                    {isContactInfoLocked ? "Change Contact Information" : "Forward"}
                                </button>
                                </div>

                                {/* Delivery Method */}
                                {currentStep >= 2 && (
                                <div className="form-subsection">
                                    <h2>Delivery Method</h2>
                                    <div className="form-group">
                                        {isDeliveryMethodLocked ? (
                                            <div className="read-only-value">
                                                {formData.deliveryMethod === "courier" ? "Courier" : formData.deliveryMethod === "parcel-machine" ? "Parcel Machine" : ""}
                                            </div>
                                        ) : (
                                            <>
                                                <div className="radio-group">
                                                    <label className="radio-label">
                                                        <input
                                                            type="radio"
                                                            name="deliveryMethod"
                                                            value="courier"
                                                            checked={formData.deliveryMethod === "courier"}
                                                            onChange={handleChange}
                                                        />
                                                        <span>Courier</span>
                                                    </label>
                                                    <label className="radio-label">
                                                        <input
                                                            type="radio"
                                                            name="deliveryMethod"
                                                            value="parcel-machine"
                                                            checked={formData.deliveryMethod === "parcel-machine"}
                                                            onChange={handleChange}
                                                        />
                                                        <span>Parcel Machine</span>
                                                    </label>
                                                </div>
                                                {errors.deliveryMethod && (
                                                    <span className="error-message">{errors.deliveryMethod}</span>
                                                )}
                                            </>
                                        )}
                                    </div>

































                                    {/* PAKIAUTOMAADID:  */}
                                    {formData.deliveryMethod === "parcel-machine" && (
                                        <div className="parcel-machine-fields">
                                            <div className="form-group">
                                                <label htmlFor="parcelMachine">
                                                    Select Parcel Machine <span className="required">*</span>
                                                </label>
                                                {isDeliveryMethodLocked ? (
                                                    <div className="read-only-value">{formData.parcelMachine || "-"}</div>
                                                ) : (
                                                    <>
                                                        <select
                                                            id="parcelMachine"
                                                            name="parcelMachine"
                                                            value={formData.parcelMachine}
                                                            onChange={handleChange}
                                                            className={errors.parcelMachine ? "error" : ""}
                                                            required
                                                        >
                                                            <option value="">Select a parcel machine</option>
                                                            {PARCEL_MACHINES.map(pm => (
                                                                <option key={pm} value={pm}>{pm}</option>
                                                            ))}
                                                        </select>
                                                        {errors.parcelMachine && (
                                                            <span className="error-message">{errors.parcelMachine}</span>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                            {!isDeliveryMethodLocked && (
                                                <button
                                                    type="button"
                                                    className="forward-button"
                                                    onClick={handleForwardFromDelivery}
                                                >
                                                    Forward
                                                </button>
                                            )}
                                        </div>
                                    )}


















































                                    {formData.deliveryMethod === "courier" && (
                                        <div className="delivery-address-fields">
                                            <div className="form-group">
                                                <label htmlFor="address">
                                                    Estonian Address <span className="required">*</span>
                                                </label>
                                                {isDeliveryMethodLocked ? (
                                                    <div className="read-only-value">
                                                        {formData.address || "-"}
                                                        {formData.postalIndex && ` (${formData.postalIndex})`}
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div id="InAadressDiv" style={{ width: "100%", minHeight: "450px" }}></div>
                                                        {errors.address && (
                                                            <span className="error-message">{errors.address}</span>
                                                        )}
                                                        {formData.address && (
                                                            <div style={{ marginTop: "0.5rem", padding: "0.75rem", backgroundColor: "#1a1a1a", borderRadius: "6px", border: "1px solid #2a2a2a" }}>
                                                                <div style={{ fontSize: "0.9rem", color: "#cccccc" }}>Selected Address:</div>
                                                                <div style={{ fontSize: "1rem", color: "#ffffff", marginTop: "0.25rem" }}>{formData.address}</div>
                                                                {formData.postalIndex && (
                                                                    <div style={{ fontSize: "0.85rem", color: "#aaaaaa", marginTop: "0.25rem" }}>Postal Index: {formData.postalIndex}</div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                            {!isDeliveryMethodLocked && (
                                                <button
                                                    type="button"
                                                    className="forward-button"
                                                    onClick={handleForwardFromDelivery}
                                                >
                                                    Forward
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {isDeliveryMethodLocked && (
                                        <button
                                            type="button"
                                            className="forward-button"
                                            onClick={handleChangeDeliveryMethod}
                                        >
                                            Change Delivery Method
                                        </button>
                                    )}
                                </div>
                                )}

                                {currentStep >= 3 && (
                                <div className="form-subsection">
                                    <h2>Payment Method</h2>
                                    <div className="form-group">
                                        <div className="radio-group">
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="paymentMethod"
                                                    value="credit-card"
                                                    checked={formData.paymentMethod === "credit-card"}
                                                    onChange={handleChange}
                                                />
                                                <span>Card (powered by Stripe)</span>
                                            </label>
                                            {/* <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="paymentMethod"
                                                    value="debit-card"
                                                    checked={formData.paymentMethod === "debit-card"}
                                                    onChange={handleChange}
                                                />
                                                <span>Debit Card</span>
                                            </label>
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="paymentMethod"
                                                    value="paypal"
                                                    checked={formData.paymentMethod === "paypal"}
                                                    onChange={handleChange}
                                                />
                                                <span>PayPal</span>
                                            </label>
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="paymentMethod"
                                                    value="bank-transfer"
                                                    checked={formData.paymentMethod === "bank-transfer"}
                                                    onChange={handleChange}
                                                />
                                                <span>Bank Transfer</span>
                                            </label> */}
                                        </div>
                                        {errors.paymentMethod && (
                                            <span className="error-message">{errors.paymentMethod}</span>
                                        )}
                                    </div>
                                    <button
                                        type="submit"
                                        className="place-order-button"
                                        disabled={isSubmitting}
                                    >
                                        {isSubmitting ? "Placing Order..." : "Place Order"}
                                    </button>
                                </div>
                                )}
                            </section>
                        </div>

                        <div className="order-summary">
                            <h2>Order Summary</h2>
                            <div className="summary-items">
                                {items.map((item: CartItem) => (
                                    <div key={item.id} className="summary-item">
                                        <div className="summary-item-info">
                                            <span className="summary-item-name">{item.name}</span>
                                            <span className="summary-item-quantity">
                                                {/* Qty: {item.quantity} */}
                                                {/* Products: {item.quantity} */}
                                                {/* Number of products: {item.quantity} */}
                                                Number of items: {item.quantity}
                                            </span>
                                        </div>
                                        <span className="summary-item-price">
                                            {formatPrice(item.price * item.quantity, item.currency)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <div className="summary-totals">
                                <div className="summary-row">
                                    <span>Items ({totalItems}):</span>
                                    <span>{formatPrice(totalPrice, currency)}</span>
                                </div>
                                <div className="summary-row">
                                    <span>Shipping:</span>
                                    <span>Free</span>
                                </div>
                                <div className="summary-row total">
                                    <span>Total:</span>
                                    <span>{formatPrice(totalPrice, currency)}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </form>
            </div>
        </main>
    );
};

export default CheckoutPage;














            // if (!response.ok) {
            //     const errorData = await response.json().catch(() => ({}));
            //     throw new Error(errorData.message || "Failed to create checkout session");
            // }

            // const data = await response.json();
            // if (data.sessionId) {
            //     sessionStorage.setItem("stripe_session_id", data.sessionId);
            // }
            // if (data.sessionUrl) {
            //     window.location.href = data.sessionUrl;
            // } else {