package com.jarlume.common.mail;

import com.jarlume.common.config.AppProperties;
import com.jarlume.common.text.Words;
import com.jarlume.user.EmailPreferenceService;
import com.jarlume.user.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

/** Puts together Jarlume's emails and hands them to the MailSender. */
@Slf4j
@Component
@RequiredArgsConstructor
public class Mailer {

    /** Letters, and a dot only after an initial, so "example.com" is not a name. */
    private static final Pattern PLAIN_NAME = Pattern.compile("(?!.*\\.[\\p{L}\\p{M}]{2})[\\p{L}\\p{M}\\u200c\\u200d'’.-]{1,30}");

    private final MailSender sender;
    private final EmailPreferenceService emailPreferences;
    private final AppProperties props;
    private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();

    public boolean isConfigured() {
        return sender.isConfigured();
    }

    /** An email people can unsubscribe from. Throws if it could not be sent, so a job can try again later. */
    public void send(User user, Words w, String subject, List<String> paragraphs, MailSender.Attachment attachment) {
        List<String> all = withHello(user, w, paragraphs);
        String stop = emailPreferences.unsubscribeLink(user.getId()), open = w.get("mail.open"), stopWords = w.get("mail.unsubscribe");
        sender.send(new MailSender.Email(user.getEmail(), user.getFullName(), subject,
                EmailPage.text(all, open, props.baseUrl(), stopWords, stop),
                EmailPage.html(all, open, props.baseUrl(), stopWords, stop), attachment));
    }

    public void welcome(User user, Words w) {
        later("Welcome", () -> send(user, w, w.get("mail.welcome.subject"),
                List.of(w.get("mail.welcome.body"), w.get("mail.welcome.emails")), null));
    }

    /** The code that proves a new person's email is theirs. Throws if it could not be sent. */
    public void signUpCode(String email, String fullName, Words w, String code) {
        // Anyone can type anyone's email in the form, so the name must not carry a message or a link to them.
        String name = User.firstName(fullName);
        boolean plain = PLAIN_NAME.matcher(name).matches();
        List<String> all = new ArrayList<>(List.of(w.get("mail.code.body"), w.get("mail.code.ignore")));
        if (plain) all.addFirst(w.get("mail.hi", name));
        String before = w.get("mail.code.before"), subject = w.get("mail.code.subject", code);
        sender.send(new MailSender.Email(email, plain ? name : email, subject,
                EmailPage.text(all, before, code, null, null), EmailPage.html(all, before, code, null, null), null));
    }

    public void passwordReset(User user, Words w, String link) {
        List<String> all = withHello(user, w, List.of(w.get("mail.reset.ignore"), w.get("mail.reset.body")));
        later("Password reset", () -> sender.send(new MailSender.Email(user.getEmail(), user.getFullName(), w.get("mail.reset.subject"),
                EmailPage.text(all, null, link, null, null), EmailPage.html(all, null, link, null, null), null)));
    }

    private static List<String> withHello(User user, Words w, List<String> paragraphs) {
        List<String> all = new ArrayList<>(List.of(w.get("mail.hi", user.firstName())));
        all.addAll(paragraphs);
        return all;
    }

    /** In the background, once the change is saved: a slow email service never slows down the website. */
    private void later(String what, Runnable send) {
        Runnable task = () -> executor.submit(() -> {
            try {
                send.run();
            } catch (RuntimeException e) {
                log.warn("{} email failed: {}", what, e.getMessage());
            }
        });
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            task.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                task.run();
            }
        });
    }
}
