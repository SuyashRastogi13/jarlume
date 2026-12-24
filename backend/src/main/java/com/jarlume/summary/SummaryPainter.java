package com.jarlume.summary;

import com.lowagie.text.Document;
import com.lowagie.text.PageSize;
import com.lowagie.text.pdf.PdfWriter;
import com.jarlume.common.text.Words;
import com.jarlume.summary.Canvas.Align;
import com.jarlume.summary.MonthSummary.Line;
import com.jarlume.summary.MonthSummary.Part;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.geom.Path2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

/**
 * Draws a month's summary in the colours of the website: as a PDF to keep or
 * print, and as a picture to share (1200 x 630, the size chat apps use for previews).
 */
@Component
public class SummaryPainter {

    static final Color INK = new Color(0x14274E), SOFT = new Color(0x485A80), LINE = new Color(0xD5E0EC),
            MANGO = new Color(0xFFC233), SUN = new Color(0xFFDB85), TOMATO = new Color(0xD43822), WHITE = Color.WHITE,
            GRASS = new Color(0xA9DE80), SKY = new Color(0xDDF2FC), PINK = new Color(0xFF9BAA), RAIL = new Color(0xEEF2F7);
    private static final Map<String, Color> COLORS = Map.of("home", new Color(0xF0609E), "groceries", new Color(0xC5DA2B),
            "eating", new Color(0xE8452C), "transport", new Color(0x2459C9), "bills", new Color(0x7A4FC4), "other", new Color(0x0C8F86));

    private static final float W = PageSize.A4.getWidth(), H = PageSize.A4.getHeight();
    private static final double M = 40, ROW = 21, TABLE_TOP = 96, TABLE_END = H - 56;
    private static final int ROWS = (int) ((TABLE_END - TABLE_TOP) / ROW);

    public byte[] pdf(MonthSummary s, String name) {
        List<Line> lines = s.expenses() == null ? List.of() : s.expenses();
        int pages = 1 + (lines.size() + ROWS - 1) / ROWS;
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 0, 0, 0, 0);
        PdfWriter writer = PdfWriter.getInstance(doc, out);
        doc.addTitle(s.words().get("mail.summary.subject", s.words().month(s.month())));
        doc.open();
        for (int page = 1; page <= pages; page++) {
            doc.newPage();
            writer.setPageEmpty(false);
            try (Canvas c = Canvas.page(writer.getDirectContent(), W, H)) {
                if (page == 1) firstPage(c, s, name);
                else list(c, s, lines.subList((page - 2) * ROWS, Math.min(lines.size(), (page - 1) * ROWS)));
                c.text("Jarlume", M, H - 24, Fonts.BOLD, 10, SOFT, Align.LEFT);
                c.text(s.words().get("sum.page", page, pages), W - M, H - 24, Fonts.TEXT, 10, SOFT, Align.RIGHT);
            }
        }
        doc.close();
        return out.toByteArray();
    }

    // ---- First page ----

    private void firstPage(Canvas c, MonthSummary s, String name) {
        Words w = s.words();
        band(c, W, 132, 10);
        coin(c, s, W - M - 36, 64, 36);
        c.text("Jarlume", M, 42, Fonts.BOLD, 14, INK, Align.LEFT);
        c.textIn(w.get("sum.title", w.month(s.month())), M, 80, W - 2 * M - 100, Fonts.HEADING, 32, 16, INK, Align.LEFT);
        String who = s.upTo() == null ? name : name + ", " + lowerFirst(w.get("sum.sofar", w.day(s.upTo())));
        c.textIn(who, M, 106, W - 2 * M - 100, Fonts.TEXT, 13, 9, INK, Align.LEFT);

        // What was spent, and how much of the plan that is
        double y = 178;
        c.text(w.get("sum.spent"), M, y, Fonts.BOLD, 13, SOFT, Align.LEFT);
        String spent = money(s, s.spent()), of = w.get("sum.of", money(s, s.planned()));
        c.textIn(spent, M, y + 40, 330, Fonts.BOLD, 40, 18, INK, Align.LEFT);
        c.textIn(of, W - M, y + 40, 170, Fonts.TEXT, 16, 9, SOFT, Align.RIGHT);
        planBar(c, s, M, y + 56, W - 2 * M, 18);

        // Three figures
        boolean over = s.left().signum() < 0;
        double third = (W - 2 * M - 24) / 3, ty = y + 92;
        tile(c, M, ty, third, over ? PINK : GRASS, w.get(over ? "sum.over" : "sum.left"), money(s, s.left().abs()));
        tile(c, M + third + 12, ty, third, SKY, w.get("sum.daily"), money(s, s.daily()));
        tile(c, M + 2 * (third + 12), ty, third, SUN, w.get("sum.income"), money(s, s.income()));

        // Where it went
        double top = ty + 96;
        c.text(w.get("sum.where"), M, top, Fonts.HEADING, 19, INK, Align.LEFT);
        if (s.before() != null) c.textIn(compared(s), W - M, top, 270, Fonts.TEXT, 12, 8, SOFT, Align.RIGHT);
        if (s.parts().isEmpty()) {
            c.text(w.get("sum.none"), M, top + 28, Fonts.TEXT, 13, SOFT, Align.LEFT);
            return;
        }
        donut(c, s, M + 66, top + 86, 64, 36);
        double ly = top + 30;
        for (Part p : s.parts()) {
            c.circle(M + 172, ly - 4.5, 6, COLORS.get(p.category()));
            c.textIn(w.category(p.category()), M + 186, ly, 150, Fonts.TEXT, 13, 9, INK, Align.LEFT);
            c.text(percent(p.amount(), s.spent()), M + 390, ly, Fonts.TEXT, 12, SOFT, Align.RIGHT);
            c.textIn(money(s, p.amount()), W - M, ly, 110, Fonts.BOLD, 13, 8, INK, Align.RIGHT);
            ly += 23;
        }

        // Day by day
        double dy = top + 190;
        c.text(w.get("sum.days"), M, dy, Fonts.HEADING, 19, INK, Align.LEFT);
        days(c, s, M, dy + 14, W - 2 * M, 76);

        // Biggest expenses, and needs against wants
        double by = dy + 138, half = 300;
        c.text(w.get("sum.biggest"), M, by, Fonts.HEADING, 19, INK, Align.LEFT);
        double ry = by + 24;
        for (Line l : s.biggest() == null ? List.<Line>of() : s.biggest()) {
            c.circle(M + 6, ry - 4.5, 5, COLORS.get(l.group()));
            c.textIn(l.what(), M + 20, ry, 180, Fonts.TEXT, 12.5, 10, INK, Align.LEFT);
            c.textIn(money(s, l.amount()), M + half - 14, ry, 84, Fonts.BOLD, 12.5, 8, INK, Align.RIGHT);
            ry += 20;
        }
        double nx = M + half + 20, nw = W - M - nx;
        c.textIn(w.get("sum.split"), nx, by, nw, Fonts.HEADING, 19, 12, INK, Align.LEFT);
        double needs = share(s.needs(), s.spent());
        c.box(nx, by + 16, nw, 20, 10, new Color(0xF5A3E0));
        c.box(nx, by + 16, nw * needs, 20, 10, new Color(0x2459C9));
        pair(c, s, nx, by + 60, nw, new Color(0x2459C9), w.get("sum.needs"), s.needs());
        pair(c, s, nx, by + 82, nw, new Color(0xF5A3E0), w.get("sum.wants"), s.wants());
    }

    private void pair(Canvas c, MonthSummary s, double x, double y, double w, Color color, String label, BigDecimal amount) {
        c.circle(x + 6, y - 4.5, 6, color);
        c.textIn(label, x + 20, y, w * 0.45, Fonts.TEXT, 12.5, 9, INK, Align.LEFT);
        c.textIn(money(s, amount), x + w, y, w * 0.45, Fonts.BOLD, 12.5, 8, INK, Align.RIGHT);
    }

    /** A bar for the whole plan, filled with the colours of what was bought. */
    private void planBar(Canvas c, MonthSummary s, double x, double y, double w, double h) {
        c.box(x, y, w, h, h / 2, RAIL);
        BigDecimal whole = s.spent().max(s.planned());
        double at = 0;
        // From the end back to the start, each one round and reaching to the left edge, so the joins stay clean.
        double[] ends = new double[s.parts().size()];
        for (int i = 0; i < ends.length; i++) ends[i] = at += share(s.parts().get(i).amount(), whole) * w;
        for (int i = ends.length - 1; i >= 0; i--) c.box(x, y, Math.max(ends[i], h), h, h / 2, COLORS.get(s.parts().get(i).category()));
    }

    private void tile(Canvas c, double x, double y, double w, Color color, String label, String value) {
        c.box(x, y, w, 62, 12, color);
        c.textIn(label, x + 14, y + 23, w - 28, Fonts.TEXT, 12, 8, INK, Align.LEFT);
        c.textIn(value, x + 14, y + 49, w - 28, Fonts.BOLD, 21, 10, INK, Align.LEFT);
    }

    private void donut(Canvas c, MonthSummary s, double cx, double cy, double r, double hole) {
        double from = 0;
        for (Part p : s.parts()) {
            double to = from + share(p.amount(), s.spent());
            c.ring(cx, cy, r, hole, from, to, COLORS.get(p.category()));
            from = to;
        }
    }

    private void days(Canvas c, MonthSummary s, double x, double y, double w, double h) {
        BigDecimal most = s.days().stream().max(BigDecimal::compareTo).orElse(BigDecimal.ONE);
        int n = s.days().size();
        double step = w / n, bar = step - 4;
        c.box(x, y + h, w, 1, 0, LINE);
        for (int i = 0; i < n; i++) {
            BigDecimal day = s.days().get(i);
            if (day.signum() > 0) {
                double tall = Math.max(3, share(day, most) * (h - 14));
                boolean top = day.equals(most);
                c.box(x + i * step + 2, y + h - tall, bar, tall, 3, top ? TOMATO : MANGO);
                if (top) {
                    double centre = Math.clamp(x + i * step + 2 + bar / 2, x + 30, x + w - 30);
                    c.textIn(money(s, day), centre, y + h - tall - 4, 110, Fonts.BOLD, 10, 7, INK, Align.CENTRE);
                }
            }
            if (i == 0 || (i + 1) % 5 == 0) c.text(String.valueOf(i + 1), x + i * step + 2 + bar / 2, y + h + 14, Fonts.TEXT, 10, SOFT, Align.CENTRE);
        }
    }

    // ---- The list on the pages after it ----

    private void list(Canvas c, MonthSummary s, List<Line> lines) {
        Words w = s.words();
        c.text(w.get("sum.list"), M, 52, Fonts.HEADING, 21, INK, Align.LEFT);
        c.textIn(w.month(s.month()), W - M, 52, 180, Fonts.TEXT, 13, 9, SOFT, Align.RIGHT);
        double[] at = {M + 10, M + 74, M + 254, M + 366};
        c.box(M, 68, W - 2 * M, 22, 8, MANGO);
        String[] heads = {"sum.date", "sum.what", "sum.category", "sum.account"};
        for (int i = 0; i < heads.length; i++) c.textIn(w.get(heads[i]), at[i], 83.5, 104, Fonts.BOLD, 11, 8, INK, Align.LEFT);
        c.textIn(w.get("sum.amount"), W - M - 10, 83.5, 70, Fonts.BOLD, 11, 8, INK, Align.RIGHT);
        double y = TABLE_TOP;
        for (Line l : lines) {
            double base = y + 14.5;
            c.textIn(w.shortDay(l.date()), at[0], base, 60, Fonts.TEXT, 11, 8, SOFT, Align.LEFT);
            c.textIn(l.what(), at[1], base, 172, Fonts.TEXT, 11, 9, INK, Align.LEFT);
            c.circle(at[2] + 4, base - 4, 4, COLORS.get(l.group()));
            c.textIn(l.category(), at[2] + 13, base, 92, Fonts.TEXT, 11, 8, INK, Align.LEFT);
            c.textIn(l.account(), at[3], base, 72, Fonts.TEXT, 11, 8, SOFT, Align.LEFT);
            c.textIn(money(s, l.amount()), W - M - 10, base, 72, Fonts.BOLD, 11, 7, INK, Align.RIGHT);
            y += ROW;
            c.box(M, y - 0.4, W - 2 * M, 0.8, 0, LINE);
        }
    }

    // ---- The picture ----

    /** @param name shown in the heading, or null; @param amounts false shows only how the money was divided */
    public byte[] picture(MonthSummary s, String name, boolean amounts) {
        Words w = s.words();
        BufferedImage image = new BufferedImage(1200, 630, BufferedImage.TYPE_INT_RGB);
        try (Canvas c = Canvas.picture(image.createGraphics())) {
            c.box(0, 0, 1200, 630, 0, MANGO);
            c.circle(1130, -40, 250, SUN);
            c.circle(60, 660, 190, SUN);
            c.text("Jarlume", 64, 84, Fonts.BOLD, 34, INK, Align.LEFT);
            coin(c, s, 1112, 74, 44);
            c.textIn(upperFirst(w.month(s.month())), 64, 178, 500, Fonts.HEADING, 68, 34, INK, Align.LEFT);
            if (name != null) c.textIn(name, 66, 224, 480, Fonts.TEXT, 32, 20, INK, Align.LEFT);

            double y = 316;
            if (amounts) {
                c.text(w.get("sum.spent"), 66, y, Fonts.TEXT, 28, INK, Align.LEFT);
                c.textIn(money(s, s.spent()), 62, y + 84, 500, Fonts.BOLD, 88, 40, INK, Align.LEFT);
                c.textIn(w.get("sum.of", money(s, s.planned())), 66, y + 126, 490, Fonts.TEXT, 28, 18, INK, Align.LEFT);
            } else {
                int used = share100(s.spent(), s.planned());
                c.text(w.get("sum.spent"), 66, y, Fonts.TEXT, 28, INK, Align.LEFT);
                c.text(used + "%", 62, y + 84, Fonts.BOLD, 88, INK, Align.LEFT);
            }
            c.box(66, 520, 480, 34, 17, WHITE);
            double filled = Math.min(1, share(s.spent(), s.planned()));
            if (filled > 0) c.box(66, 520, Math.max(34, 480 * filled), 34, 17, s.left().signum() < 0 ? TOMATO : INK);

            c.box(620, 128, 516, 440, 36, WHITE);
            if (s.parts().isEmpty()) {
                c.textIn(w.get("sum.none"), 878, 356, 440, Fonts.BOLD, 30, 18, SOFT, Align.CENTRE);
            } else {
                donut(c, s, 878, 256, 100, 56);
                double ly = 402;
                for (Part p : s.parts().subList(0, Math.min(4, s.parts().size()))) {
                    c.circle(668, ly - 9, 12, COLORS.get(p.category()));
                    c.textIn(w.category(p.category()), 692, ly, 240, Fonts.TEXT, 26, 16, INK, Align.LEFT);
                    c.textIn(amounts ? money(s, p.amount()) : percent(p.amount(), s.spent()), 1100, ly, 170, Fonts.BOLD, 26, 14, INK, Align.RIGHT);
                    ly += 43;
                }
            }
        }
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    // ---- Small helpers ----

    /** A mango band whose lower edge is torn like a shop receipt. */
    private static void band(Canvas c, double w, double h, double tooth) {
        Path2D shape = new Path2D.Double();
        shape.moveTo(0, 0);
        shape.lineTo(w, 0);
        shape.lineTo(w, h);
        int teeth = (int) Math.round(w / (tooth * 2));
        double step = w / teeth;
        for (int i = teeth; i > 0; i--) {
            shape.lineTo((i - 0.5) * step, h + tooth);
            shape.lineTo((i - 1) * step, h);
        }
        shape.closePath();
        c.fill(shape, MANGO);
    }

    private static void coin(Canvas c, MonthSummary s, double x, double y, double r) {
        c.circle(x, y, r, INK);
        c.circle(x, y, r * 0.74, WHITE);
        String sign = s.money().currency().symbol();
        if (!Fonts.BOLD.canWrite(sign)) sign = s.currency();
        double size = sign.length() > 1 ? r * 0.56 : r * 0.95;
        c.textIn(sign, x, y + size * 0.33, r * 1.25, Fonts.BOLD, size, 6, INK, Align.CENTRE);
    }

    static String money(MonthSummary s, BigDecimal amount) {
        String text = s.money().format(amount);
        return Fonts.BOLD.canWrite(text.replace('\u00a0', ' ')) ? text : s.money().formatWithCode(amount);
    }

    static String compared(MonthSummary s) {
        Words w = s.words();
        BigDecimal difference = s.spent().subtract(s.before());
        String month = w.monthName(s.month().minusMonths(1));
        String amount = money(s, difference.abs());
        // Too small to see in this currency is the same.
        if (amount.equals(money(s, BigDecimal.ZERO))) return w.get("sum.same", month);
        return w.get(difference.signum() < 0 ? "sum.less" : "sum.more", amount, month);
    }

    private static String percent(BigDecimal part, BigDecimal whole) {
        int p = share100(part, whole);
        return p == 0 && part.signum() > 0 ? "<1%" : p + "%";
    }

    private static int share100(BigDecimal part, BigDecimal whole) {
        return whole.signum() == 0 ? 0 : part.multiply(BigDecimal.valueOf(100)).divide(whole, 0, RoundingMode.HALF_UP).intValue();
    }

    private static double share(BigDecimal part, BigDecimal whole) {
        return whole.signum() == 0 ? 0 : part.doubleValue() / whole.doubleValue();
    }

    private static String upperFirst(String text) {
        return Character.toUpperCase(text.charAt(0)) + text.substring(1);
    }

    /** "Up to 24 December" goes on after a comma as "up to 24 December". */
    private static String lowerFirst(String text) {
        return Character.toLowerCase(text.charAt(0)) + text.substring(1);
    }
}
