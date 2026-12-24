package com.jarlume.summary;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.jarlume.data.Book;
import com.jarlume.data.Expense;
import com.jarlume.common.text.Words;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import javax.imageio.ImageIO;
import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Draws summaries from the website's sample data. The files stay in target/summaries to look at. */
class SummaryPainterTest {

    record Sample(Book book, List<Expense> expenses) {
    }

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final SummaryPainter painter = new SummaryPainter();

    static MonthSummary summary(String lang, String currency, YearMonth month, LocalDate today) {
        try (var in = SummaryPainterTest.class.getResourceAsStream("/sample.json")) {
            ObjectNode root = (ObjectNode) JSON.readTree(in);
            ((ObjectNode) root.get("book")).put("lang", lang).put("currency", currency);
            Sample s = JSON.treeToValue(root, Sample.class);
            return SummaryService.build(s.book(), in(s, month), in(s, month.minusMonths(1)), month, today);
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    private static List<Expense> in(Sample s, YearMonth month) {
        return s.expenses().stream().filter(e -> YearMonth.from(e.date()).equals(month)).toList();
    }

    @ParameterizedTest
    @CsvSource({"en,INR", "hi,INR", "de,EUR", "ja,JPY", "es,USD", "fr,IDR", "en,AFN"})
    void drawsEveryLanguage(String lang, String currency) throws Exception {
        MonthSummary s = summary(lang, currency, YearMonth.of(2026, 12), LocalDate.of(2026, 12, 24));
        byte[] pdf = painter.pdf(s, "Asha Rao"), png = painter.picture(s, "Asha", true);
        Path dir = Files.createDirectories(Path.of("target/summaries"));
        Files.write(dir.resolve(lang + "-" + currency + ".pdf"), pdf);
        Files.write(dir.resolve(lang + "-" + currency + ".png"), png);

        assertThat(new PdfReader(pdf).getNumberOfPages()).isEqualTo(3);
        assertThat(ImageIO.read(new ByteArrayInputStream(png)).getWidth()).isEqualTo(1200);
        assertThat(pdf.length).isLessThan(600_000);
    }

    @Test
    void textInThePdfCanBeRead() throws Exception {
        MonthSummary s = summary("en", "INR", YearMonth.of(2026, 11), LocalDate.of(2026, 12, 24));
        String text = new PdfTextExtractor(new PdfReader(painter.pdf(s, "Asha Rao"))).getTextFromPage(1);
        assertThat(text).contains("Your November 2026", "Asha Rao", "Where it went", s.money().format(s.spent()));
    }

    @Test
    void hiddenAmountsShowOnlyShares() throws Exception {
        MonthSummary s = summary("en", "INR", YearMonth.of(2026, 11), LocalDate.of(2026, 12, 24)).totalsOnly();
        assertThat(s.expenses()).isNull();
        Files.write(Files.createDirectories(Path.of("target/summaries")).resolve("hidden.png"), painter.picture(s, null, false));
    }

    @Test
    void anEmptyMonthIsStillAPage() throws Exception {
        MonthSummary s = summary("en", "INR", YearMonth.of(2024, 1), LocalDate.of(2026, 12, 24));
        assertThat(s.spent()).isZero();
        assertThat(new PdfReader(painter.pdf(s, "Asha")).getNumberOfPages()).isEqualTo(1);
        assertThat(painter.picture(s, null, true)).isNotEmpty();
        assertThat(Words.in("en").get("sum.none")).isNotBlank();
    }
}
