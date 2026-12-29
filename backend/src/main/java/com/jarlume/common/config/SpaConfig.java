package com.jarlume.common.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * The website is the files in resources/static, served from the same address
 * as the API. Links in emails and Google's sign-in open one of these addresses, and the website's
 * own script reads the address and shows the right page.
 */
@Configuration
public class SpaConfig implements WebMvcConfigurer {

    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/reset-password").setViewName("forward:/index.html");
        registry.addViewController("/google").setViewName("forward:/index.html");
        registry.addViewController("/join").setViewName("forward:/index.html");
        registry.addViewController("/unsubscribe").setViewName("forward:/index.html");
    }
}
