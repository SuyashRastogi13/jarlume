package com.jarlume.share;

import com.jarlume.common.text.Words;
import com.jarlume.share.ShareDtos.Card;
import org.springframework.web.util.HtmlUtils;

/**
 * The page behind a share link. It is made on the server because chat apps read
 * the preview tags without running any script.
 */
final class SharePage {

    private SharePage() {
    }

    static String html(Card card, String slug, String baseUrl) {
        Words w = Words.in(card == null ? "en" : card.summary().lang());
        String title = card == null ? "Jarlume" : title(card, w), image = baseUrl + "/s/" + slug + "/picture.png";
        String preview = card == null ? "" : """
                <meta property="og:type" content="website">
                <meta property="og:site_name" content="Jarlume">
                <meta property="og:title" content="%1$s">
                <meta property="og:image" content="%2$s">
                <meta property="og:image:width" content="1200">
                <meta property="og:image:height" content="630">
                <meta name="twitter:card" content="summary_large_image">""".formatted(esc(title), esc(image));
        String body = card == null ? "<p>" + esc(w.get("share.gone")) + "</p>"
                : "<img src=\"/s/" + esc(slug) + "/picture.png\" width=\"1200\" height=\"630\" alt=\"" + esc(title) + "\">";
        return """
                <!DOCTYPE html>
                <html lang="%s">
                <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <meta name="robots" content="noindex">
                <title>%s</title>
                %s
                <link rel="stylesheet" href="/share.css">
                </head>
                <body>
                <main>
                <h1>%s</h1>
                %s
                <a href="/">%s</a>
                </main>
                </body>
                </html>
                """.formatted(card == null ? "en" : esc(card.summary().lang()), esc(title), preview, esc(title), body, esc(w.get("share.start")));
    }

    private static String title(Card card, Words w) {
        String month = w.month(card.summary().month());
        return card.name() == null ? w.get("share.title", month) : w.get("share.titleName", month, card.name());
    }

    private static String esc(String s) {
        return HtmlUtils.htmlEscape(s, "UTF-8");
    }
}
