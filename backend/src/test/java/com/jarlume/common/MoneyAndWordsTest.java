package com.jarlume.common;

import com.jarlume.common.text.Money;
import com.jarlume.common.text.Words;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;

class MoneyAndWordsTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {"INR|5000|₹5,000", "INR|123456789.5|₹12,34,56,789.50", "INR|100000|₹1,00,000", "INR|999|₹999",
            "INR|-20|-₹20", "INR|0|₹0", "USD|92.911|$1.00", "USD|9291100|$100,000.00", "JPY|1000|¥1,743", "AED|2529.9|AED\u00a0100.00"})
    void moneyLooksLikeOnTheWebsite(String currency, BigDecimal rupees, String text) {
        assertThat(Money.in(currency, null).format(rupees)).isEqualTo(text);
    }

    @Test
    void everyLanguageHasEveryWord() throws Exception {
        Properties en = words("en");
        for (String lang : Words.LANGUAGES) {
            Properties other = words(lang);
            assertThat(other.keySet()).as(lang).isEqualTo(en.keySet());
            en.forEach((key, text) -> assertThat(holes(other.getProperty((String) key))).as(lang + " " + key).isEqualTo(holes((String) text)));
        }
        assertThat(Words.in("xx").get("mail.hi", "{1}")).isEqualTo("Hi {1},");
    }

    private static Properties words(String lang) throws Exception {
        Properties p = new Properties();
        p.load(new InputStreamReader(MoneyAndWordsTest.class.getResourceAsStream("/words/" + lang + ".properties"), StandardCharsets.UTF_8));
        return p;
    }

    private static String holes(String text) {
        return text.chars().filter(Character::isDigit).filter(c -> text.contains("{" + (char) c + "}")).distinct().sorted()
                .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append).toString();
    }
}
