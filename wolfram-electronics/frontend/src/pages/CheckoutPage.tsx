// import React from "react";
import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useCart, type CartItem } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../utils/apiClient";
import { buildApiUrl } from "../utils/apiConfig";
import { isNetworkError, NETWORK_ERROR_MESSAGE } from "../utils/networkError";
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
                                                            <option value="Tallinna Akadeemia Coop Konsumi pakiautomaat">Tallinna Akadeemia Coop Konsumi pakiautomaat</option>
                                                            <option value="Tallinna Nõmme tee 23 Maxima X pakiautomaat">Tallinna Nõmme tee 23 Maxima X pakiautomaat</option>
                                                            <option value="Tallinna Nõmme turu pakiautomaat">Tallinna Nõmme turu pakiautomaat</option>
                                                            <option value="Tallinna Nurmenuku pakiautomaat">Tallinna Nurmenuku pakiautomaat</option>
                                                            <option value="Tallinna Õismäe Maxima XX pakiautomaat">Tallinna Õismäe Maxima XX pakiautomaat</option>
                                                            <option value="Tallinna Paasiku Grossi pakiautomaat">Tallinna Paasiku Grossi pakiautomaat</option>
                                                            <option value="Tallinna Pääsküla RIMI pakiautomaat">Tallinna Pääsküla RIMI pakiautomaat</option>
                                                            <option value="Tallinna Paepargi Maxima XX pakiautomaat">Tallinna Paepargi Maxima XX pakiautomaat</option>
                                                            <option value="Tallinna Pallasti pakiautomaat">Tallinna Pallasti pakiautomaat</option>
                                                            <option value="Tallinna Pärnu mnt 390b Maxima X pakiautomaat">Tallinna Pärnu mnt 390b Maxima X pakiautomaat</option>
                                                            <option value="Tallinna Pelgulinna Selveri pakiautomaat">Tallinna Pelgulinna Selveri pakiautomaat</option>
                                                            <option value="Tallinna Pirita Keskuse pakiautomaat">Tallinna Pirita Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Pirita Selveri pakiautomaat">Tallinna Pirita Selveri pakiautomaat</option>
                                                            <option value="Tallinna Põhja pst Neste pakiautomaat">Tallinna Põhja pst Neste pakiautomaat</option>
                                                            <option value="Tallinna Punane 50 pakiautomaat">Tallinna Punane 50 pakiautomaat</option>
                                                            <option value="Tallinna Rannamõisa Lidl pakiautomaat">Tallinna Rannamõisa Lidl pakiautomaat</option>
                                                            <option value="Tallinna Raudalu Coop Konsumi pakiautomaat">Tallinna Raudalu Coop Konsumi pakiautomaat</option>
                                                            <option value="Tallinna Rocca al Mare pakiautomaat">Tallinna Rocca al Mare pakiautomaat</option>
                                                            <option value="Tallinna Sikupilli pakiautomaat">Tallinna Sikupilli pakiautomaat</option>
                                                            <option value="Tallinna Smuuli Maxima XX pakiautomaat">Tallinna Smuuli Maxima XX pakiautomaat</option>
                                                            <option value="Tallinna Solaris Keskuse pakiautomaat">Tallinna Solaris Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Sõpruse pst 171 Maxima X pakiautomaat">Tallinna Sõpruse pst 171 Maxima X pakiautomaat</option>
                                                            <option value="Tallinna Sõpruse Rimi pakiautomaat">Tallinna Sõpruse Rimi pakiautomaat</option>
                                                            <option value="Tallinna Stockmanni pakiautomaat">Tallinna Stockmanni pakiautomaat</option>
                                                            <option value="Tallinna Stroomi Keskuse pakiautomaat">Tallinna Stroomi Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Sütiste Maxima X pakiautomaat">Tallinna Sütiste Maxima X pakiautomaat</option>
                                                            <option value="Tallinna T1 Keskuse pakiautomaat">Tallinna T1 Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Tähesaju Selveri pakiautomaat">Tallinna Tähesaju Selveri pakiautomaat</option>
                                                            <option value="Tallinna Talleke ja Pullike pakiautomaat">Tallinna Talleke ja Pullike pakiautomaat</option>
                                                            <option value="Tallinna Taltech pakiautomaat">Tallinna Taltech pakiautomaat</option>
                                                            <option value="Tallinna Tammsaare Ärikeskuse pakiautomaat">Tallinna Tammsaare Ärikeskuse pakiautomaat</option>
                                                            <option value="Tallinna Tammsaare Maxima XX pakiautomaat">Tallinna Tammsaare Maxima XX pakiautomaat</option>
                                                            <option value="Tallinna Tatari 51 pakiautomaat">Tallinna Tatari 51 pakiautomaat</option>
                                                            <option value="Tallinna Tatari Rimi pakiautomaat">Tallinna Tatari Rimi pakiautomaat</option>
                                                            <option value="Tallinna Telliskivi Rimi pakiautomaat">Tallinna Telliskivi Rimi pakiautomaat</option>
                                                            <option value="Tallinna Tondi Selveri pakiautomaat">Tallinna Tondi Selveri pakiautomaat</option>
                                                            <option value="Tallinna Tondiraba Maxima XX pakiautomaat">Tallinna Tondiraba Maxima XX pakiautomaat</option>
                                                            <option value="Tallinna Tööstuse Rimi pakiautomaat">Tallinna Tööstuse Rimi pakiautomaat</option>
                                                            <option value="Tallinna Torupilli Selveri pakiautomaat">Tallinna Torupilli Selveri pakiautomaat</option>
                                                            <option value="Tallinna Ülemiste City Selveri pakiautomaat">Tallinna Ülemiste City Selveri pakiautomaat</option>
                                                            <option value="Tallinna Ümera Maxima XX pakiautomaat">Tallinna Ümera Maxima XX pakiautomaat</option>
                                                            <option value="Tallinna Valdeku Maxima X pakiautomaat">Tallinna Valdeku Maxima X pakiautomaat</option>
                                                            <option value="Tallinna Valdeku Selver ABC pakiautomaat">Tallinna Valdeku Selver ABC pakiautomaat</option>
                                                            <option value="Tallinna Vikerlase Rimi pakiautomaat">Tallinna Vikerlase Rimi pakiautomaat</option>
                                                            <option value="Tallinna Vilde tee Maxima XX pakiautomaat">Tallinna Vilde tee Maxima XX pakiautomaat</option>
                                                            <option value="Tallinna Viru Keskuse bussiterminali pakiautomaat">Tallinna Viru Keskuse bussiterminali pakiautomaat</option>
                                                            <option value="Tallinna Apollo Plaza pakiautomaat">Tallinna Apollo Plaza pakiautomaat</option>
                                                            <option value="Tallinna Arsenali Keskuse pakiautomaat">Tallinna Arsenali Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Astangu Maxima X pakiautomaat">Tallinna Astangu Maxima X pakiautomaat</option>
                                                            <option value="Tallinna Balti Jaama pakiautomaat">Tallinna Balti Jaama pakiautomaat</option>
                                                            <option value="Tallinna Balti Jaama turu pakiautomaat">Tallinna Balti Jaama turu pakiautomaat</option>
                                                            <option value="Tallinna Donte Ärikeskuse pakiautomaat">Tallinna Donte Ärikeskuse pakiautomaat</option>
                                                            <option value="Tallinna Ehitajate tee Grossi pakiautomaat">Tallinna Ehitajate tee Grossi pakiautomaat</option>
                                                            <option value="Tallinna Ehitajate tee Maxima XXX pakiautomaat">Tallinna Ehitajate tee Maxima XXX pakiautomaat</option>
                                                            <option value="Tallinna Haabersti Rimi pakiautomaat">Tallinna Haabersti Rimi pakiautomaat</option>
                                                            <option value="Tallinna Idakeskuse pakiautomaat">Tallinna Idakeskuse pakiautomaat</option>
                                                            <option value="Tallinna Jannseni Maxima X pakiautomaat">Tallinna Jannseni Maxima X pakiautomaat</option>
                                                            <option value="Tallinna Järve Keskuse pakiaautomaat">Tallinna Järve Keskuse pakiaautomaat</option>
                                                            <option value="Tallinna Järveotsa Grossi pakiautomaat">Tallinna Järveotsa Grossi pakiautomaat</option>
                                                            <option value="Tallinna Juhkentali Rimi pakiautomaat">Tallinna Juhkentali Rimi pakiautomaat</option>
                                                            <option value="Tallinna Kadaka Selveri pakiautomaat">Tallinna Kadaka Selveri pakiautomaat</option>
                                                            <option value="Tallinna Kakumäe Selveri pakiautomaat">Tallinna Kakumäe Selveri pakiautomaat</option>
                                                            <option value="Tallinna Kärberi Keskuse pakiautomaat">Tallinna Kärberi Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Kari Grossipoe pakiautomaat">Tallinna Kari Grossipoe pakiautomaat</option>
                                                            <option value="Tallinna Kivila Grossi pakiautomaat">Tallinna Kivila Grossi pakiautomaat</option>
                                                            <option value="Tallinna Kolde Rimi pakiautomaat">Tallinna Kolde Rimi pakiautomaat</option>
                                                            <option value="Tallinna Kollase keskuse pakiautomaat">Tallinna Kollase keskuse pakiautomaat</option>
                                                            <option value="Tallinna Kristiine Keskuse pakiautomaat">Tallinna Kristiine Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Läänemere Selveri pakiautomaat">Tallinna Läänemere Selveri pakiautomaat</option>
                                                            <option value="Tallinna Lasnamäe Centrumi pakiautomaat">Tallinna Lasnamäe Centrumi pakiautomaat</option>
                                                            <option value="Tallinna Lasnamäe Prisma pakiautomaat">Tallinna Lasnamäe Prisma pakiautomaat</option>
                                                            <option value="Tallinna Lastekodu Grossi pakiautomaat">Tallinna Lastekodu Grossi pakiautomaat</option>
                                                            <option value="Tallinna Linnamäe Maxima XXX pakiautomaat">Tallinna Linnamäe Maxima XXX pakiautomaat</option>
                                                            <option value="Tallinna Luha 17 pakiautomaat">Tallinna Luha 17 pakiautomaat</option>
                                                            <option value="Tallinna Magdaleena pakiautomaat">Tallinna Magdaleena pakiautomaat</option>
                                                            <option value="Tallinna Magistrali Keskuse pakiautomaat">Tallinna Magistrali Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Mähe Grossi pakiautomaat">Tallinna Mähe Grossi pakiautomaat</option>
                                                            <option value="Tallinna Männiku Rimi pakiautomaat">Tallinna Männiku Rimi pakiautomaat</option>
                                                            <option value="Tallinna Marienthali keskuse pakiautomaat">Tallinna Marienthali keskuse pakiautomaat</option>
                                                            <option value="Tallinna Merimetsa Selveri pakiautomaat">Tallinna Merimetsa Selveri pakiautomaat</option>
                                                            <option value="Tallinna Mustakivi Keskuse pakiautomaat">Tallinna Mustakivi Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Mustamäe Keskuse pakiautomaat">Tallinna Mustamäe Keskuse pakiautomaat</option>
                                                            <option value="Tallinna Mustika Keskuse pakiaautomaat">Tallinna Mustika Keskuse pakiaautomaat</option>
                                                            <option value="Tallinna Nautica Keskuse pakiautomaat">Tallinna Nautica Keskuse pakiautomaat</option>
                                                            <option value="Haabneeme Coop Konsumi pakiautomaat">Haabneeme Coop Konsumi pakiautomaat</option>
                                                            <option value="Klooga pakiautomaat">Klooga pakiautomaat</option>
                                                            <option value="Muuga Maxima X pakiautomaat">Muuga Maxima X pakiaautomaat</option>
                                                            <option value="Alavere pakiautomaat">Alavere pakiaautomaat</option>
                                                            <option value="Viimsi Pärnamäe Rimi pakiautomaat">Viimsi Pärnamäe Rimi pakiaautomaat</option>
                                                            <option value="Järveküla Rimi pakiautomaat">Järveküla Rimi pakiaautomaat</option>
                                                            <option value="Padise Keskuse tee pakiautomaat">Padise Keskuse tee pakiautomaat</option>
                                                            <option value="Paldiski Coop Konsumi pakiautomaat">Paldiski Coop Konsumi pakiautomaat</option>
                                                            <option value="Paldiski Maxima X pakiaautomaat">Paldiski Maxima X pakiaautomaat</option>
                                                            <option value="Jüri Coop Konsumi pakiautomaat">Jüri Coop Konsumi pakiautomaat</option>
                                                            <option value="Jüri Grossi pakiaautomaat">Jüri Grossi pakiaautomaat</option>
                                                            <option value="Peetri Keskuse pakiautomaat">Peetri Keskuse pakiaautomaat</option>
                                                            <option value="Kose Grossi pakiautomaat">Kose Grossi pakiautomaat</option>
                                                            <option value="Peetri Selveri pakiautomaat">Peetri Selveri pakiautomaat</option>
                                                            <option value="Tiskre Prisma pakiautomaat">Tiskre Prisma pakiautomaat</option>
                                                            <option value="Kose-Uuemõisa pakiautomaat">Kose-Uuemõisa pakiautomaat</option>
                                                            <option value="Turba kaupluse pakiaautomaat">Turba kaupluse pakiaautomaat</option>
                                                            <option value="Kostivere Meie kaupluse pakiautomaat">Kostivere Meie kaupluse pakiautomaat</option>
                                                            <option value="Kaasiku pakiautomaat">Kaasiku pakiautomaat</option>
                                                            <option value="Raasiku Coop Konsumi pakiaautomaat">Raasiku Coop Konsumi pakiaautomaat</option>
                                                            <option value="Vääna pakiautomaat">Vääna pakiaautomaat</option>
                                                            <option value="Vääna-Jõesuu kauplus Maksis pakiautomaat">Vääna-Jõesuu kauplus Maksis pakiautomaat</option>
                                                            <option value="Vaida Coop kaupluse pakiautomaat">Vaida Coop kaupluse pakiautomaat</option>
                                                            <option value="Kuusalu Coop Konsumi pakiaautomaat">Kuusalu Coop Konsumi pakiaautomaat</option>
                                                            <option value="Randvere Meie kaupluse pakiautomaat">Randvere Meie kaupluse pakiaautomaat</option>
                                                            <option value="Veskimöldre Keskuse pakiaautomaat">Veskimöldre Keskuse pakiaautomaat</option>
                                                            <option value="Viimsi Grossi pakiaautomaat">Viimsi Grossi pakiaautomaat</option>
                                                            <option value="Viimsi Kaubanduskeskuse pakiaautomaat">Viimsi Kaubanduskeskuse pakiaautomaat</option>
                                                            <option value="Viimsi Rimi pakiaautomaat">Viimsi Rimi pakiaautomaat</option>
                                                            <option value="Laagri Coop Maksimarketi pakiaautomaat">Laagri Coop Maksimarketi pakiaautomaat</option>
                                                            <option value="Laagri Veskitammi Maxima X pakiaautomaat">Laagri Veskitammi Maxima X pakiaautomaat</option>
                                                            <option value="Laagri Veskitammi Selver ABC pakiaautomaat">Laagri Veskitammi Selver ABC pakiaautomaat</option>
                                                            <option value="Lagedi Keskusehoone pakiautomaat">Lagedi Keskusehoone pakiaautomaat</option>
                                                            <option value="Roo Prisma pakiaautomaat">Roo Prisma pakiaautomaat</option>
                                                            <option value="Roobuka pakiautomaat">Roobuka pakiautomaat</option>
                                                            <option value="Saku Coop Ehituskeskuse pakiaautomaat">Saku Coop Ehituskeskuse pakiaautomaat</option>
                                                            <option value="Laulasmaa Selver ABC pakiaautomaat">Laulasmaa Selver ABC pakiaautomaat</option>
                                                            <option value="Saku Selveri pakiaautomaat">Saku Selveri pakiaautomaat</option>
                                                            <option value="Saue Grossi pakiaautomaat">Saue Grossi pakiaautomaat</option>
                                                            <option value="Saue Kaubakeskuse pakiaautomaat">Saue Kaubakeskuse pakiaautomaat</option>
                                                            <option value="Tabasalu Keskuse pakiaautomaat">Tabasalu Keskuse pakiaautomaat</option>
                                                            <option value="Tabasalu Rimi pakiaautomaat">Tabasalu Rimi pakiaautomaat</option>
                                                            <option value="Haiba Bussijaama pakiaautomaat">Haiba Bussijaama pakiaautomaat</option>
                                                            <option value="Leppneeme sadama pakiaautomaat">Leppneeme sadama pakiaautomaat</option>
                                                            <option value="Loksa Grossi pakiaautomaat">Loksa Grossi pakiaautomaat</option>
                                                            <option value="Aruküla Coop Konsumi pakiaautomaat">Aruküla Coop Konsumi pakiaautomaat</option>
                                                            <option value="Loo Grossi pakiaautomaat">Loo Grossi pakiautomaat</option>
                                                            <option value="Aegviidu Meie kaupluse pakiaautomaat">Aegviidu Meie kaupluse pakiaautomaat</option>
                                                            <option value="Kehra Coop Konsumi pakiaautomaat">Kehra Coop Konsumi pakiaautomaat</option>
                                                            <option value="Luige Keskuse pakiaautomaat">Luige Keskuse pakiaautomaat</option>
                                                            <option value="Harku Raamatukogu pakiaautomaat">Harku Raamatukogu pakiaautomaat</option>
                                                            <option value="Harkujärve Meie kaupluse pakiaautomaat">Harkujärve Meie kaupluse pakiaautomaat</option>
                                                            <option value="Keila Grossi pakiaautomaat">Keila Grossi pakiaautomaat</option>
                                                            <option value="Maardu Grossi pakiaautomaat">Maardu Grossi pakiaautomaat</option>
                                                            <option value="Maardu Maxima X pakiaautomaat">Maardu Maxima X pakiaautomaat</option>
                                                            <option value="Maardu Maxima XX pakiaautomaat">Maardu Maxima XX pakiaautomaat</option>
                                                            <option value="Keila Maxima X pakiaautomaat">Keila Maxima X pakiaautomaat</option>
                                                            <option value="Maardu Pärli Keskuse pakiaautomaat">Maardu Pärli Keskuse pakiaautomaat</option>
                                                            <option value="Keila Rõõmu kaubamaja pakiaautomaat">Keila Rõõmu kaubamaja pakiaautomaat</option>
                                                            <option value="Kiili Coop Konsumi pakiaautomaat">Kiili Coop Konsumi pakiautomaat</option>
                                                            <option value="Kiisa Coop kaupluse pakiaautomaat">Kiisa Coop kaupluse pakiaautomaat</option>
                                                            <option value="Muraste Coop Konsumi pakiaautomaat">Muraste Coop Konsumi pakiaautomaat</option>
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