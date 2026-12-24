package com.jarlume.common.mail;

/** Sends one email. Two versions: Brevo (real email) and a log-only one for local use. */
public interface MailSender {

    void send(Email email);

    /** False when no email service is set up, so emails only appear in the server log. */
    boolean isConfigured();

    record Email(String to, String toName, String subject, String text, String html, Attachment attachment) {
    }

    record Attachment(String fileName, byte[] content) {
    }
}
