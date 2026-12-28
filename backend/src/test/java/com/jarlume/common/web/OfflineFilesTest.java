package com.jarlume.common.web;

import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** If one file in the list of sw.js is missing, browsers refuse the whole offline copy. */
class OfflineFilesTest extends IntegrationTest {

    @Test
    void everyFileForOfflineUseIsThereAndNothingIsForgotten() throws Exception {
        String worker, page;
        try (var in = getClass().getResourceAsStream("/static/sw.js")) { worker = new String(in.readAllBytes(), StandardCharsets.UTF_8); }
        try (var in = getClass().getResourceAsStream("/static/index.html")) { page = new String(in.readAllBytes(), StandardCharsets.UTF_8); }
        String list = worker.substring(worker.indexOf("FILES = ["), worker.indexOf("];"));
        var files = Pattern.compile("'(/[^']*)'").matcher(list).results().map(m -> m.group(1)).toList();
        assertThat(files).contains("/", "/js/site.js");
        for (String f : files) mvc.perform(get(f)).andExpect(status().isOk());
        var used = Pattern.compile("(?:src|href)=\"(/(?:js|css)/[^\"]+)\"").matcher(page).results().map(m -> m.group(1)).toList();
        assertThat(used).isNotEmpty();
        assertThat(files).containsAll(used);
        assertThat(worker).contains("'/vendor/three/three.module.js'");
    }
}
