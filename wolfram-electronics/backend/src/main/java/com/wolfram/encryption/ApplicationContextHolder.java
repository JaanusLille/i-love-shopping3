package com.wolfram.encryption;

import org.springframework.context.ApplicationContext;
import org.springframework.context.ApplicationContextAware;
import org.springframework.stereotype.Component;



// Provides static access to Spring ApplicationContext for use by JPA AttributeConverters



@Component
public class ApplicationContextHolder implements ApplicationContextAware {

    private static ApplicationContext context;

    @Override
    public void setApplicationContext(ApplicationContext applicationContext) {
        // context = applicationObject;
        context = applicationContext;
    }

    public static ApplicationContext getContext() {
        return context;
    }

    public static <T> T getBean(Class<T> beanClass) {
        // if (context != null) {
        if (context == null) {
            throw new IllegalStateException("ApplicationContext not yet initialized");
        }
        return context.getBean(beanClass);
    }
}
