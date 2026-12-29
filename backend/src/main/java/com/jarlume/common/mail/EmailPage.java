package com.jarlume.common.mail;

import org.springframework.web.util.HtmlUtils;

import java.util.List;

/** The look every email shares: white card, Jarlume's name on mango, plain words. */
public final class EmailPage {

    private EmailPage() {
    }

    /**
     * Links are shown as plain text on purpose, not as buttons: the email service rewrites real
     * links to pass through its click counter, which can break them. Mail apps still make them clickable.
     *
     * @param paragraphs   what the email says, in order
     * @param link         the address to open or the code to type, with the words before it
     * @param stopWords    "Stop these emails", or null for emails about a password
     * @param stopLink     the unsubscribe address, or null
     */
    public static String html(List<String> paragraphs, String linkWords, String link, String stopWords, String stopLink) {
        StringBuilder out = new StringBuilder("""
                <div style="background:#FFF0CC;padding:24px 12px;font-family:'Trebuchet MS',Verdana,sans-serif;color:#14274E">\
                <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden">\
                <div style="background:#FFC233;padding:16px 24px;font-size:24px;font-weight:bold">Jarlume</div>\
                <div style="padding:20px 24px 24px;font-size:16px;line-height:1.55">""");
        for (String p : paragraphs) out.append("<p style=\"margin:0 0 14px\">").append(esc(p)).append("</p>");
        out.append("<p style=\"margin:18px 0 0;word-break:break-all\">");
        if (linkWords != null) out.append(esc(linkWords)).append("<br>");
        out.append("<b>").append(esc(link)).append("</b></p></div></div>");
        if (stopLink != null) {
            out.append("<p style=\"max-width:520px;margin:14px auto 0;font-size:13px;color:#485A80;word-break:break-all\">")
                    .append(esc(stopWords)).append("<br>").append(esc(stopLink)).append("</p>");
        }
        return out.append("</div>").toString();
    }

    public static String text(List<String> paragraphs, String linkWords, String link, String stopWords, String stopLink) {
        return String.join("\n\n", paragraphs) + "\n\n" + (linkWords == null ? "" : linkWords + "\n") + link
                + (stopLink == null ? "" : "\n\n" + stopWords + "\n" + stopLink);
    }

    private static String esc(String s) {
        return HtmlUtils.htmlEscape(s, "UTF-8");
    }
}
