package com.parroquia.catequesis;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class CatequesisApplication {

    public static void main(String[] args) {
        SpringApplication.run(CatequesisApplication.class, args);
    }
}
