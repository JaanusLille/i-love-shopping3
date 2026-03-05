import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { buildApiUrl } from "../utils/apiConfig";
import { getRecaptchaToken } from "../utils/recaptcha";
import "./ContactPage.css";
// WOLFRAM ELECTRONICS

const MAX_ATTACHMENTS = 3;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_FILE_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".txt", ".doc", ".docx"];

const SUBJECT_OPTIONS = [
    "Order issue",
    "Payment problem",
    "Delivery question",
    "Return / refund",
    "Product question",
    "Warranty / repair",
    "Technical support",
    "Other",
];

const ContactPage: React.FC = () => {
    // const [a, setA] = useState<ProductAccount[]>([]);
    // const [b, setB] = useState<SelectOption[]>([]);
    // const [ddddd, setDdddd] = useState<SelectOption[]>([]);
    // const [sss, setSss] = useState(true);
    const { user } = useAuth();
    const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
    const [email, setEmail] = useState("");
    const [message, setMessage] = useState("");
    const [attachments, setAttachments] = useState<File[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);











    useEffect(() => {
        if (user?.email) {
            setEmail(user.email);
        }
    }, [user?.email]);

    const attachmentNames = useMemo(
        () => attachments.map((file) => file.name).join(", "),
        [attachments]
    );

    const validateFiles = (files: File[]) => {
        if (files.length > MAX_ATTACHMENTS) {
            return `You can attach up to ${MAX_ATTACHMENTS} files.`;
            // Attachmentide hulk sõltub töötaja ametist
        }

        for (const file of files) {
            if (file.size > MAX_FILE_SIZE_BYTES) {
                return `File "${file.name}" is too large. Maximum is 5 MB per file.`;
            }

            const lowerName = file.name.toLowerCase();
            const allowed = ALLOWED_FILE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
            if (!allowed) {
                return `File "${file.name}" is not allowed. Use: ${ALLOWED_FILE_EXTENSIONS.join(", ")}`;
            }
        }

        return null;
    };
    const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? []);
        const validationError = validateFiles(files);
        if (validationError) {
            setError(validationError);
            setAttachments([]);
            return;
        }
        setError(null);
        setAttachments(files);
    };
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);

        //         const trimmedEmail = email.trim();
        // const trimmedMessage = message.trim();
        // if (!trimmedEmail) {
        //     setError("Please enter your email.");
        
        const trimmedEmail = email.trim();
        const trimmedMessage = message.trim();
        if (!trimmedEmail) {
            setError("Please enter your email.");
            return;
        }
        if (!trimmedMessage) {
            setError("Please enter a message.");
            return;
        }
        // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ 
        // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ 
        // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ 
        // ÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄÄ 
        setIsSubmitting(true);
        try {
            const formData = new FormData();
            formData.append("subject", subject);
            formData.append("email", trimmedEmail);
            formData.append("message", trimmedMessage);
            try {
                const recaptchaToken = await getRecaptchaToken("contact_form_submit");
                formData.append("recaptchaToken", recaptchaToken);
            } catch {
                formData.append("recaptchaToken", "");
            }
            attachments.forEach((file) => formData.append("attachments", file));
            const response = await fetch(buildApiUrl("support/contact"), {
                method: "POST",
                body: formData,
            });
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || "Could not send contact message.");
            }
            setSuccess("Your message has been sent. Our support team will get back to you soon.");
            setMessage("");
            setAttachments([]);
        } catch (err: unknown) {
            const messageText = err instanceof Error ? err.message : "Could not send contact message.";
            setError(messageText);
        } finally {
            setIsSubmitting(false);
        }
    };
    return (
        <main className="contact-page">
            <div className="contact-container">
                <div className="contact-header">
                    <h1>Contact Support</h1>
                    <p>Need help? Send us a message and we will respond as soon as possible.</p>
                </div>

                {error && <div className="contact-alert contact-alert-error">{error}</div>}
                {success && <div className="contact-alert contact-alert-success">{success}</div>}

                <form className="contact-form" onSubmit={handleSubmit}>
                    <div className="contact-form-group">
                        <label htmlFor="contact-subject">Subject</label>
                        <select
                            id="contact-subject"
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            required
                            disabled={isSubmitting}
                        >
                            {SUBJECT_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="contact-form-group">
                        <label htmlFor="contact-email">Email</label>
                        <input
                            id="contact-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="your.email@example.com"
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="contact-form-group">
                        <label htmlFor="contact-attachments">Attachments (optional)</label>
                        <input
                            id="contact-attachments"
                            type="file"
                            multiple
                            onChange={handleAttachmentChange}
                            accept={ALLOWED_FILE_EXTENSIONS.join(",")}
                            disabled={isSubmitting}
                        />
                        <small>
                            Up to {MAX_ATTACHMENTS} files, max 5 MB each ({ALLOWED_FILE_EXTENSIONS.join(", ")}).
                        </small>
                        {attachmentNames && (
                            <div className="contact-attachment-list">
                                Selected: {attachmentNames}
                            </div>
                        )}
                    </div>

                    <div className="contact-form-group">
                        <label htmlFor="contact-message">Message</label>
                        <textarea
                            id="contact-message"
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder="Describe your issue or question..."
                            rows={7}
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    <button type="submit" className="contact-send-button" disabled={isSubmitting}>
                        {isSubmitting ? "Sending..." : "Send"}
                    </button>
                </form>
                {/* Support form töötab */}
                {/* !!! */}
                {/* 
                // 
                 */}
            </div>
        </main>
    );
};

export default ContactPage;



// const ContactPageForWolframElectronics: React.FC = () => {
    // const [a, setA] = useState<ProductAccount[]>([]);
    // const [b, setB] = useState<SelectOption[]>([]);
    // const [ddddd, setDdddd] = useState<SelectOption[]>([]);
    // const [sss, setSss] = useState(true);
    // const { WolframElectronicsUser } = useAuth();
    // const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
    // const [email, setEmail] = useState("");
    // const [WolframElectronics, setWolframElectronics] = useState("");
    // const [attachments, setAttachments] = useState<File[]>([]);
    // const [isSubmitting, setIsSubmitting] = useState(false);
    // const [error, setError] = useState<string | null>(null);
    // const [elagu, setElagu] = useState<string | null>(null);