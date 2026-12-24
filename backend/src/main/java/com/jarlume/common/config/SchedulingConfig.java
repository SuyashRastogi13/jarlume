package com.jarlume.common.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Turns on @Scheduled methods (used by the data export job). */
@Configuration
@EnableScheduling
public class SchedulingConfig {
}
