package com.jarlume.summary;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.node.ObjectNode;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class SummaryApiTest extends IntegrationTest {

    @Autowired SummaryJob job;

    @Test
    void anyMonthCanBeDownloaded() throws Exception {
        Person who = signUpWithSample();
        byte[] pdf = mvc.perform(as(who, get("/api/summary/2026-11.pdf"))).andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"jarlume-2026-11.pdf\""))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(new PdfTextExtractor(new PdfReader(pdf)).getTextFromPage(1)).contains("Your November 2026", "Asha Rao");
        reply(as(who, get("/api/summary/2027-02.pdf")), 400);
        reply(as(who, get("/api/summary/2026-13.pdf")), 400);
        reply(get("/api/summary/2026-11.pdf"), 401);
        reply(as(signUp(), get("/api/summary/2026-11.pdf")), 400); // nothing saved yet
    }

    @ParameterizedTest
    @CsvSource({"2026-12-30T21:00,", "2026-12-31T19:59,", "2026-12-31T20:00,2026-12", "2027-01-01T00:10,2026-12", "2027-01-02T23:00,2026-12",
            "2027-01-03T00:10,", "2027-02-28T20:30,2027-02", "2027-03-01T05:00,2027-02"})
    void dueAtTheEndOfTheMonth(LocalDateTime now, String month) {
        assertThat(SummaryJob.dueMonth(now)).isEqualTo(Optional.ofNullable(month).map(YearMonth::parse));
    }

    @Test
    void sentOnceAtTheEndOfTheMonth() throws Exception {
        Person who = signUpWithSample(), nothingSaved = signUp();
        outbox.sent.clear();
        assertThat(job.run()).isZero();
        at(LocalDateTime.of(2026, 12, 31, 20, 5));
        assertThat(job.run()).isEqualTo(1);
        var mail = mailTo(who, "Your summary for December 2026");
        assertThat(mail.attachment().fileName()).isEqualTo("jarlume-2026-12.pdf");
        assertThat(mail.text()).contains("In December 2026 you spent ₹", "Your monthly amount was ₹5,000.", "unsubscribe");
        assertThat(job.run()).isZero();
        assertThat(outbox.sent).noneMatch(e -> e.to().equals(nothingSaved.email()) && e.subject().contains("summary")); // the welcome email may still be on its way
    }

    @Test
    void itIsTriedAgainWhenEmailIsDownAndNotSentWhenTurnedOff() throws Exception {
        Person who = signUpWithSample();
        at(LocalDateTime.of(2026, 12, 31, 20, 5));
        outbox.broken = true;
        assertThat(job.run()).isZero();
        reply(as(who, body(put("/api/users/me/emails"), Map.of("summaryEmails", false, "reminderEmails", true))), 200);
        outbox.broken = false;
        assertThat(job.run()).isZero();
        reply(as(who, body(put("/api/users/me/emails"), Map.of("summaryEmails", true, "reminderEmails", true))), 200);
        assertThat(job.run()).isEqualTo(1);
    }

    @Test
    void writtenInTheirLanguageAndMoney() throws Exception {
        ObjectNode book = (ObjectNode) sample().get("book");
        book.put("lang", "hi").put("currency", "USD").putObject("pin").put("cur", "USD").put("rupees", 100);
        Person who = signUpWith(book);
        at(LocalDateTime.of(2026, 12, 31, 20, 5));
        job.run();
        assertThat(mailTo(who, "दिसंबर 2026").text()).contains("नमस्ते Asha", "$50.00");
    }
}
