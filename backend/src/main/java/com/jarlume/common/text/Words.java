package com.jarlume.common.text;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The words used in emails and summaries, in the language the person chose on the
 * website. Each language is one file in resources/words.
 */
public final class Words {

    public static final List<String> LANGUAGES = List.of("en", "hi", "de", "ja", "es", "fr");
    private static final Map<String, Words> ALL = new ConcurrentHashMap<>();

    private final Locale locale;
    private final Properties words = new Properties();

    private Words(String lang) {
        // "en-GB" puts the day before the month, as the website does.
        this.locale = Locale.forLanguageTag(lang.equals("en") ? "en-GB" : lang);
        try (InputStream in = Words.class.getResourceAsStream("/words/" + lang + ".properties")) {
            words.load(new InputStreamReader(in, StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** The words of one language; English for a language there is no file for. */
    public static Words in(String lang) {
        return ALL.computeIfAbsent(lang != null && LANGUAGES.contains(lang) ? lang : "en", Words::new);
    }

    /** The sentence for this key, with {0}, {1} and so on filled in. */
    public String get(String key, Object... values) {
        String text = words.getProperty(key);
        if (text == null) throw new IllegalArgumentException("No words for " + key);
        // One pass, so a "{1}" typed by a person in a name is never filled in.
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < text.length(); i++) {
            if (text.charAt(i) == '{' && i + 2 < text.length() && text.charAt(i + 2) == '}') {
                out.append(values[text.charAt(i + 1) - '0']);
                i += 2;
            } else {
                out.append(text.charAt(i));
            }
        }
        return out.toString();
    }

    public String category(String id) {
        return get("cat." + id);
    }

    /** "December 2026" */
    public String month(YearMonth month) {
        return DateTimeFormatter.ofLocalizedPattern("yMMMM").withLocale(locale).format(month);
    }

    /** "December" */
    public String monthName(YearMonth month) {
        return DateTimeFormatter.ofPattern("LLLL", locale).format(month);
    }

    /** "24 December" */
    public String day(LocalDate day) {
        return DateTimeFormatter.ofLocalizedPattern("MMMMd").withLocale(locale).format(day);
    }

    /** "24 Dec" */
    public String shortDay(LocalDate day) {
        return DateTimeFormatter.ofLocalizedPattern("MMMd").withLocale(locale).format(day);
    }
}
