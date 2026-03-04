package com.wolfram;

import com.wolfram.encryption.EncryptionProperties;
import io.github.cdimascio.dotenv.Dotenv;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;
// import org.springframework.boot.autoconfigure.domain.EntityScan;
// import org.springframework.data.jpa.repository.config.EnableJpaRepositories;


@SpringBootApplication
@EnableScheduling
@EnableConfigurationProperties(EncryptionProperties.class)
// @EntityScan(basePackages = "com.wolfram")
// @EnableJpaRepositories(basePackages = "com.wolfram")

public class BackendApplication {

	public static void main(String[] args) {
		// Load .env file if it exists
		try {
			Dotenv dotenv = Dotenv.configure()
				.directory("./")
				.ignoreIfMissing()
				.load();
			
			// Set environment  variables from .env file
			dotenv.entries().forEach(entry -> {
				System.setProperty(entry.getKey(), entry.getValue());
			});
		} catch (Exception e) {
			// .env file not found or error  loading it. 	Continue without it
			System.out.println("Note: .env file not found or could not be loaded. Using system environment variables.");
		}
		
		SpringApplication.run(BackendApplication.class, args);
	}

}
