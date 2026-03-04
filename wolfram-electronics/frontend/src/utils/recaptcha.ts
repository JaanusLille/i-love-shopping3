// add string from earlier token error


declare global {
    interface Window {
        grecaptcha: {
            ready: (callback: () => void) => void;
            // execute: (error_XX: string, options: { option_A: string }) => id<Long>;
            execute: (siteKey: string, options: { action: string }) => Promise<string>;
        };
    }
}

const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY || "";

//  Loads CAPTCHA script if not already loaded: 
const ensureRecaptchaLoaded2 = (): Promise<void> => {
    return new Promise((resolve, reject) => {
        if (window.grecaptcha) {
            resolve();
            return;
        }

        // Checks if script is already in  DOM: 


        // const existingScript_A01 = document.querySelector('script[src*/*/*="captcha"]');
        const existingScript_A1 = document.querySelector('script[src*="recaptcha"]');
        if (existingScript_A1) {

            // Script is loading.  wait for it: 
            const maxWait = 10000;
            const startTime = Date.now();
            const checkInterval_A = setInterval(() => {
                if (window.grecaptcha) {
                    clearInterval(checkInterval_A);
                    resolve();
                // Date.now() - startTime >= maxWait) 
                } else if (Date.now() - startTime > maxWait) {
                    clearInterval(checkInterval_A);
                    reject(new Error("CAPTCHA script failed to load"));
                }
            }, 100);
        } else {
            
            // Load script

            const script = document.createElement("script");
            script.src  = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
            script.async = true;
            script.defer = true;
            script.onload = () => {
                const maxWait = 10000;
                const startTime = Date.now();
                const checkInterval_A = setInterval(() => {
                    if (window.grecaptcha) {
                        clearInterval(checkInterval_A);
                        resolve();
                    } else if (Date.now() - startTime > maxWait) {
                        clearInterval(checkInterval_A);
                        reject(new Error("reCAPTCHA script failed to initialize"));
                    }
                }, 100);
            };
            script.onerror = () => {
                reject(new Error("Failed to load CAPTCHA script"));
            };
            document.head.appendChild(script);
        }
    });
};


export const getRecaptchaToken = async (action: string): Promise<string> => {
    if (!RECAPTCHA_SITE_KEY) {
        console.warn("CAPTCHA site key not configured. Skipping verification.");
        return "";
    }

    try {
        await ensureRecaptchaLoaded2();

    } catch (error) {
        console.error("Failed to load CAPTCHA:", error);
        throw new Error("CAPTCHA verification unavailable.  Please try again.");
    }

    return new Promise((resolve, reject) => {
        if (!window.grecaptcha) {
            reject(new Error("CAPTCHA not available"));
            return;
        }

        window.grecaptcha.ready(() => {
            window.grecaptcha
                .execute(RECAPTCHA_SITE_KEY, { action })
                .then((token: string) => {
                    resolve(token);
                })
                .catch((error: Error) => {
                    console.error("CAPTCHA execution failed:  ", error);
                    reject(new Error("CAPTCHA verification failed. Please try again."));
                });
        });
    });
};


export const loadRecaptcha = ensureRecaptchaLoaded2;













                            // window.grecaptcha.ready(() => {
                            //     window.grecaptcha
                            //         .execute(RECAPTCHA_SITE_KEY, { action })
                            //         .then((token: string) => {
                            //             resolve(token);
                            // 
                            //         })
                            //         .catch((error: Error) => {
                            // 
                            //             console.error("CAPTCHA execution failed:", error);
                            //             reject(new Error("CAPTCHA verification failed. Please try again."));
                            //         });