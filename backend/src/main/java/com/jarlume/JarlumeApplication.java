package com.jarlume;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

// Accounts are ours (see the auth package), so Spring's built-in single user is left out.
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@ConfigurationPropertiesScan
public class JarlumeApplication {

    static {
        // The summary is drawn with Java's own graphics, which must not look for a screen.
        System.setProperty("java.awt.headless", "true");
    }

    public static void main(String[] args) {
        DatabaseAddress.readFrom(System.getenv("DB_URL")).forEach(System::setProperty);
        SpringApplication.run(JarlumeApplication.class, args);
    }
}
