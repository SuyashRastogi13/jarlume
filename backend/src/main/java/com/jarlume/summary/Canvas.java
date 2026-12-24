package com.jarlume.summary;

import com.lowagie.text.pdf.PdfContentByte;

import java.awt.*;
import java.awt.font.FontRenderContext;
import java.awt.font.TextLayout;
import java.awt.geom.*;
import java.util.ArrayList;
import java.util.List;

/**
 * Draws shapes and text on a picture or on a PDF page, with the same calls for both.
 * Positions are measured from the top left corner.
 */
final class Canvas implements AutoCloseable {

    enum Align { LEFT, CENTRE, RIGHT }

    private static final FontRenderContext MEASURE = new FontRenderContext(null, true, true);

    private final Graphics2D g;
    private final PdfContentByte pdf;
    private final double height;
    private final List<Runnable> pdfText = new ArrayList<>();

    static Canvas picture(Graphics2D g) {
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
        return new Canvas(g, null, 0);
    }

    static Canvas page(PdfContentByte pdf, float width, float height) {
        return new Canvas(pdf.createGraphicsShapes(width, height), pdf, height);
    }

    private Canvas(Graphics2D g, PdfContentByte pdf, double height) {
        this.g = g;
        this.pdf = pdf;
        this.height = height;
    }

    void fill(Shape shape, Color color) {
        g.setColor(color);
        g.fill(shape);
    }

    void box(double x, double y, double w, double h, double corner, Color color) {
        if (w > 0 && h > 0) fill(new RoundRectangle2D.Double(x, y, w, h, Math.min(corner * 2, w), Math.min(corner * 2, h)), color);
    }

    void circle(double cx, double cy, double r, Color color) {
        fill(new Ellipse2D.Double(cx - r, cy - r, 2 * r, 2 * r), color);
    }

    /** A piece of a ring, from and to given as shares of the whole circle, clockwise from the top. */
    void ring(double cx, double cy, double r, double hole, double from, double to, Color color) {
        Area piece = new Area(new Arc2D.Double(cx - r, cy - r, 2 * r, 2 * r, 90 - from * 360, -(to - from) * 360, Arc2D.PIE));
        piece.subtract(new Area(new Ellipse2D.Double(cx - hole, cy - hole, 2 * hole, 2 * hole)));
        fill(piece, color);
    }

    static double width(String text, Fonts font, double size) {
        double w = 0;
        for (Fonts.Run run : font.runs(text)) w += layout(run, size).getAdvance();
        return w;
    }

    /** One line of text; y is the line the letters stand on. */
    void text(String text, double x, double y, Fonts font, double size, Color color, Align align) {
        double at = align == Align.LEFT ? x : x - width(text, font, size) / (align == Align.CENTRE ? 2 : 1);
        for (Fonts.Run run : font.runs(text)) {
            TextLayout layout = layout(run, size);
            if (pdf != null && !needsShaping(run.text())) {
                // Real text, so it can be searched and copied. Written after the shapes, which end up below it.
                double left = at;
                pdfText.add(() -> {
                    pdf.beginText();
                    pdf.setColorFill(color);
                    pdf.setFontAndSize(run.face().pdf(), (float) size);
                    pdf.setTextMatrix((float) left, (float) (height - y));
                    pdf.showText(run.text());
                    pdf.endText();
                });
            } else {
                // Hindi letters join up in ways the PDF library can't do, so their outlines are drawn.
                fill(layout.getOutline(AffineTransform.getTranslateInstance(at, y)), color);
            }
            at += layout.getAdvance();
        }
    }

    /** The same, made smaller until it fits, and cut with "…" if it would get too small to read. */
    void textIn(String text, double x, double y, double maxWidth, Fonts font, double size, double smallest, Color color, Align align) {
        double s = size;
        while (s > smallest && width(text, font, s) > maxWidth) s = Math.max(smallest, s - 0.5);
        text(cut(text, font, s, maxWidth), x, y, font, s, color, align);
    }

    static String cut(String text, Fonts font, double size, double maxWidth) {
        if (width(text, font, size) <= maxWidth) return text;
        int end = text.length();
        while (end > 1 && width(text.substring(0, end) + "…", font, size) > maxWidth) end = text.offsetByCodePoints(end, -1);
        return text.substring(0, end).strip() + "…";
    }

    private static TextLayout layout(Fonts.Run run, double size) {
        return new TextLayout(run.text(), run.face().java().deriveFont((float) size), MEASURE);
    }

    private static boolean needsShaping(String text) {
        return text.codePoints().anyMatch(c -> c >= 0x0590 && c <= 0x10FF);
    }

    @Override
    public void close() {
        g.dispose();
        pdfText.forEach(Runnable::run);
    }
}
