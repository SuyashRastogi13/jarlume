package com.jarlume.summary;

import com.lowagie.text.DocumentException;
import com.lowagie.text.pdf.BaseFont;

import java.awt.Font;
import java.awt.FontFormatException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The website's own fonts, and which one can write which letters. Baloo 2 has Latin and
 * Hindi letters, M PLUS Rounded has Japanese ones, Kavoon is the brush lettering of the headings.
 */
enum Fonts {
    TEXT("Baloo2-500", "MPlus-500"),
    BOLD("Baloo2-800", "MPlus-800"),
    HEADING("Kavoon", "Baloo2-800", "MPlus-800");

    /** The same file twice: once for Java's graphics and once for the PDF. */
    record Face(Font java, BaseFont pdf) {
    }

    record Run(String text, Face face) {
    }

    private final List<Face> faces;

    Fonts(String... files) {
        List<Face> list = new ArrayList<>();
        for (String file : files) list.add(Files.load(file));
        faces = List.copyOf(list);
    }

    /** The text in pieces, each with a font that has all its letters. Letters no font has are left out. */
    List<Run> runs(String text) {
        for (Face face : faces) if (face.java().canDisplayUpTo(text) < 0) return List.of(new Run(text, face));
        List<Run> runs = new ArrayList<>();
        StringBuilder piece = new StringBuilder();
        Face current = null;
        for (int i = 0; i < text.length(); ) {
            int letter = text.codePointAt(i);
            i += Character.charCount(letter);
            Face face = current != null && current.java().canDisplay(letter) ? current
                    : faces.stream().filter(f -> f.java().canDisplay(letter)).findFirst().orElse(null);
            if (face == null) continue;
            if (face != current && !piece.isEmpty()) {
                runs.add(new Run(piece.toString(), current));
                piece.setLength(0);
            }
            current = face;
            piece.appendCodePoint(letter);
        }
        if (!piece.isEmpty()) runs.add(new Run(piece.toString(), current));
        return runs;
    }

    boolean canWrite(String text) {
        return text.codePoints().allMatch(c -> faces.stream().anyMatch(f -> f.java().canDisplay(c)));
    }

    /** Loads each file once, however many styles use it. */
    private static final class Files {
        private static final Map<String, Face> LOADED = new HashMap<>();

        static Face load(String file) {
            return LOADED.computeIfAbsent(file, name -> {
                try (InputStream in = Fonts.class.getResourceAsStream("/fonts/" + name + ".ttf")) {
                    byte[] bytes = in.readAllBytes();
                    return new Face(Font.createFont(Font.TRUETYPE_FONT, new ByteArrayInputStream(bytes)),
                            BaseFont.createFont(name + ".ttf", BaseFont.IDENTITY_H, BaseFont.EMBEDDED, true, bytes, null));
                } catch (IOException e) {
                    throw new UncheckedIOException(e);
                } catch (FontFormatException | DocumentException e) {
                    throw new IllegalStateException("Could not load font " + name, e);
                }
            });
        }
    }
}
