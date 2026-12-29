package com.jarlume;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * Database hosts such as Neon give one address with everything in it:
 * postgresql://name:password@host/database. Java wants the three parts separately.
 */
final class DatabaseAddress {

    /** Not only encrypted: the certificate is checked too, against the authorities Java trusts, so nothing can pose as the database. */
    private static final String NEON = "?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory";

    private DatabaseAddress() {
    }

    /** The settings to use instead, or nothing when it is empty or already a jdbc: address. */
    static Map<String, String> readFrom(String address) {
        if (address == null || !address.strip().matches("(?s)postgres(ql)?://.*")) return Map.of();
        URI uri = URI.create(address.strip());
        String[] login = uri.getRawUserInfo() == null ? new String[0] : uri.getRawUserInfo().split(":", 2);
        if (login.length < 2 || uri.getHost() == null) {
            throw new IllegalArgumentException("DB_URL needs a user name, a password and a host");
        }
        // Neon's pooled address can't hold the lock that database updates need, so its direct one is used
        String host = uri.getHost().replaceFirst("-pooler(\\..*\\.neon\\.tech)$", "$1");
        boolean local = host.equals("localhost") || host.equals("127.0.0.1");
        return Map.of(
                "DB_URL", "jdbc:postgresql://" + host + (uri.getPort() < 0 ? "" : ":" + uri.getPort()) + uri.getRawPath()
                        + (local ? "" : host.endsWith(".neon.tech") ? NEON : "?sslmode=require"),
                "DB_USERNAME", decode(login[0]),
                "DB_PASSWORD", decode(login[1]));
    }

    private static String decode(String part) {
        return URLDecoder.decode(part.replace("+", "%2B"), StandardCharsets.UTF_8);
    }
}
