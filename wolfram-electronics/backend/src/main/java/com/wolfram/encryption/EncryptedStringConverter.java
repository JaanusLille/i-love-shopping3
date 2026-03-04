package com.wolfram.encryption;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;




// JPA AttributeConverter that encrypts and decrypts string fields at rest
// Uses FieldEncryptionService from Spring context 



@Converter
public class EncryptedStringConverter implements AttributeConverter<String, String> {

    @Override
    public String convertToDatabaseColumn(String attribute) {
        if (attribute == null || attribute.isEmpty()) {
            return attribute;
        }
        return getEncryptionService().encrypt(attribute);
    }

    @Override
    public String convertToEntityAttribute(String dbData) {
        if (dbData == null || dbData.isEmpty()) {
            return dbData;
        }
        return getEncryptionService().decrypt(dbData);
    }

    private FieldEncryptionService getEncryptionService() {
        return ApplicationContextHolder.getBean(FieldEncryptionService.class);
    }
}

// Hiljem lisada krüpteerimise peatükk README-ssse