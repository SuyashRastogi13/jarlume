package com.jarlume.common.text;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Amounts are kept in rupees. This writes them in the person's own currency,
 * the same way the website does: ₹1,00,000 or $1,234.50.
 *
 * @param rupees what one unit of the currency costs in rupees
 */
public record Money(Currency currency, BigDecimal rupees) {

    /** One line of resources/currencies.txt. */
    public record Currency(String code, String name, String symbol, BigDecimal rupees, int digits) {
    }

    private static final Map<String, Currency> CURRENCIES = load();

    public static Map<String, Currency> currencies() {
        return CURRENCIES;
    }

    /** @param rupees the rate this person's amounts were typed at, or null for the built-in one */
    public static Money in(String code, BigDecimal rupees) {
        Currency currency = CURRENCIES.getOrDefault(code, CURRENCIES.get("INR"));
        boolean usable = rupees != null && rupees.signum() > 0 && currency.code().equals(code);
        return new Money(currency, usable ? rupees : currency.rupees());
    }

    public String format(BigDecimal amount) {
        return format(amount, currency.symbol());
    }

    /** With the code instead of the sign, for a font that doesn't have the sign: "AMD 1,200". */
    public String formatWithCode(BigDecimal amount) {
        return format(amount, currency.code());
    }

    private String format(BigDecimal amount, String sign) {
        BigDecimal value = amount.divide(rupees, Math.max(2, currency.digits()), RoundingMode.HALF_UP);
        boolean paise = currency.code().equals("INR") && value.stripTrailingZeros().scale() > 0;
        BigDecimal shown = value.abs().setScale(paise ? 2 : currency.digits(), RoundingMode.HALF_UP);
        String text = shown.toPlainString();
        int dot = text.indexOf('.');
        String whole = dot < 0 ? text : text.substring(0, dot), rest = dot < 0 ? "" : text.substring(dot);
        // Letters need a space before the figure (AED 120), signs do not (₹120).
        String gap = sign.matches(".*[A-Za-z.]$") ? "\u00a0" : "";
        return (value.signum() < 0 ? "-" : "") + sign + gap + group(whole, currency.code().equals("INR")) + rest;
    }

    /** 1234567 becomes 12,34,567 for rupees and 1,234,567 for the rest. */
    private static String group(String digits, boolean indian) {
        StringBuilder out = new StringBuilder();
        int first = digits.length() - 3;
        for (int i = 0; i < digits.length(); i++) {
            int left = digits.length() - i;
            if (i > 0 && (indian ? left == 3 || (left > 3 && (first - i) % 2 == 0) : left % 3 == 0)) out.append(',');
            out.append(digits.charAt(i));
        }
        return out.toString();
    }

    private static Map<String, Currency> load() {
        Map<String, Currency> all = new LinkedHashMap<>();
        try (BufferedReader in = new BufferedReader(new InputStreamReader(
                Money.class.getResourceAsStream("/currencies.txt"), StandardCharsets.UTF_8))) {
            for (String line; (line = in.readLine()) != null; ) {
                if (line.isBlank() || line.startsWith("#")) continue;
                String[] p = line.split("\\|");
                all.put(p[0], new Currency(p[0], p[1], p[2], new BigDecimal(p[3]), Integer.parseInt(p[4])));
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return all;
    }
}
