package com.wolfram.service;

import dev.samstevens.totp.code.*;
import dev.samstevens.totp.exceptions.QrGenerationException;
import dev.samstevens.totp.qr.QrData;
import dev.samstevens.totp.qr.QrGenerator;
import dev.samstevens.totp.qr.ZxingPngQrGenerator;
import dev.samstevens.totp.secret.DefaultSecretGenerator;
import dev.samstevens.totp.secret.SecretGenerator;
import dev.samstevens.totp.time.SystemTimeProvider;
import dev.samstevens.totp.time.TimeProvider;
import org.springframework.stereotype.Service;

import static dev.samstevens.totp.util.Utils.getDataUriForImage;

@Service
public class TwoFactorService {

    private final SecretGenerator secretGenerator;
    private final QrGenerator qrGenerator;
    // 
    private final CodeVerifier codeVerifier;

    public TwoFactorService() {

        this.secretGenerator = new DefaultSecretGenerator();
        this.qrGenerator = new ZxingPngQrGenerator();

        TimeProvider timeProvider = new SystemTimeProvider();
        CodeGenerator codeGenerator = new DefaultCodeGenerator();
        this.codeVerifier = new DefaultCodeVerifier(codeGenerator, timeProvider);
    }


    public String generateSecret() {
        // Impordi secretgenerator
        return secretGenerator.generate();
    }

    // Generate QR code URI for the secret::

    public String generateQrCodeDataUri(String secret, String email, String issuer) {
        QrData data = new QrData.Builder()
                .label(email).secret(secret).issuer(issuer).algorithm(HashingAlgorithm.SHA1).digits(6).period(30).build();
             // .algorithm(HashingAlgorithm.SHA1).build();
            //  byte[] qr_AA1 = qrGenerator(new QrData.Builder());
            // Võta if loop ära. Kasuta try ja catch
        try {
            byte[] qrCodeImage = qrGenerator.generate(data);
            return getDataUriForImage(qrCodeImage, qrGenerator.getImageMimeType());
        } catch (QrGenerationException e) {
            // new_ErrorMessage1("Failed to generate QR code", e.data );
            throw new RuntimeException("Failed to generate QR code", e);
        }
    }

    // Verif a totp code 
    // compare with secret
    // Kui kood on null ja secret on null, siis returni null
    // Kui  

    public boolean verifyCode(String code, String secret) {
        if (code == null || secret == null) {
            return false;
        } try {
            return codeVerifier.isValidCode(secret, code);
        } catch (Exception e) {
            return false;
        }
    }
}
// 
// CodeGenerator a1 = new DefaultCodeGenerator();
// this.codeVerifier = new DefaultCodeVerifier(a1, timeProvider);