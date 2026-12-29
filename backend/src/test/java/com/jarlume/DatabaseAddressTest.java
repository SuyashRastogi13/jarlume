package com.jarlume;

import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class DatabaseAddressTest {

    @Test
    void splitsAnAddressPastedFromNeon() {
        assertThat(DatabaseAddress.readFrom(" postgresql://owner:p%40s+s@ep-calm-1-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require\n"))
                .isEqualTo(Map.of(
                        "DB_URL", "jdbc:postgresql://ep-calm-1.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory",
                        "DB_USERNAME", "owner",
                        "DB_PASSWORD", "p@s+s"));
    }

    @Test
    void leavesOtherAddressesAlone() {
        assertThat(DatabaseAddress.readFrom(null)).isEmpty();
        assertThat(DatabaseAddress.readFrom("jdbc:postgresql://localhost/jarlume")).isEmpty();
    }
}
