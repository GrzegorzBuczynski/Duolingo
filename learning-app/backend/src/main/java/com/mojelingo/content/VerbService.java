package com.mojelingo.content;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.StoryDto;
import com.mojelingo.content.dto.VerbDto;
import com.mojelingo.content.dto.VerbFileDto;
import com.mojelingo.content.dto.VerbSummary;

/** Tryb Czasowniki: lista kursu i odmiana czasownika zlozona dla pary jezykow z pliku content/verbs/items. */
@Service
public class VerbService {

    private final ContentService contentService;
    private final VerbCatalog catalog;
    private final JsonLoader jsonLoader;
    private final String mediaBaseUrl;

    public VerbService(ContentService contentService, VerbCatalog catalog, JsonLoader jsonLoader,
            @Value("${app.media-base-url:/media/}") String mediaBaseUrl) {
        this.contentService = contentService;
        this.catalog = catalog;
        this.jsonLoader = jsonLoader;
        this.mediaBaseUrl = mediaBaseUrl;
    }

    public List<VerbSummary> getVerbs(String courseId) {
        CourseDto course = contentService.findCourse(courseId);
        return catalog.list(course.lang(), course.sourceLang());
    }

    /** ID sprawdzane na liscie kursu, wiec sciezka pliku powstaje tylko ze znanych ID. */
    public VerbDto getVerb(String courseId, String verbId) {
        CourseDto course = contentService.findCourse(courseId);
        VerbSummary summary = catalog.list(course.lang(), course.sourceLang()).stream()
                .filter(v -> v.id().equals(verbId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Czasownik nie istnieje"));
        VerbFileDto file = jsonLoader.read(VerbCatalog.DIR + "items/" + summary.id() + ".json", VerbFileDto.class);
        return assemble(file, summary, course.lang(), course.sourceLang(), catalog.tenses(course.lang()), mediaBaseUrl);
    }

    static VerbDto assemble(VerbFileDto file, VerbSummary summary, String lang, String sourceLang,
            List<VerbCatalog.TenseName> tenses, String mediaBaseUrl) {
        Map<String, String> audio = file.audio().getOrDefault(lang, Map.of());
        Map<String, List<String>> forms = file.forms().get(lang);
        Map<String, List<String>> source = file.forms().get(sourceLang);
        List<VerbDto.Tense> list = new ArrayList<>();
        for (VerbCatalog.TenseName tense : tenses) {
            List<String> cells = forms.get(tense.slot());
            if (cells == null) {
                continue; // np. stan ("to know") bez czasow ciaglych
            }
            List<String> equivalents = source.getOrDefault(tense.slot(), List.of());
            List<VerbDto.Row> rows = new ArrayList<>();
            for (int i = 0; i < cells.size(); i++) {
                if (!cells.get(i).isEmpty()) {
                    String[] parts = split(cells.get(i));
                    rows.add(new VerbDto.Row(parts[0], parts[1],
                            i < equivalents.size() ? phrase(equivalents.get(i)) : "", url(audio.get(parts[1]), mediaBaseUrl)));
                }
            }
            List<StoryDto.Sentence> examples = Stream.concat(
                            Stream.ofNullable(file.examples().get(tense.slot())),
                            file.more().getOrDefault(lang, Map.of()).getOrDefault(tense.slot(), List.of()).stream())
                    .filter(s -> s.get(lang) != null && s.get(sourceLang) != null)
                    .map(s -> new StoryDto.Sentence(s.get(lang), s.get(sourceLang), url(audio.get(s.get(lang)), mediaBaseUrl), null))
                    .toList();
            list.add(new VerbDto.Tense(tense.slot(), tense.name(), tense.label(), rows, examples));
        }
        Map<String, StoryDto.Gloss> glossary = new LinkedHashMap<>();
        file.glossary().getOrDefault(lang, Map.of()).forEach((word, translations) -> glossary.put(word,
                new StoryDto.Gloss(translations.get(sourceLang), url(audio.get(word), mediaBaseUrl), null)));
        return new VerbDto(summary.id(), lang, summary.level(), summary.text(), summary.translation(),
                url(audio.get(summary.text()), mediaBaseUrl), list, glossary);
    }

    /** "j'|ai fait" -> ["j'", "ai fait"]; forma bez zaimka -> ["", forma]. */
    private static String[] split(String cell) {
        int bar = cell.indexOf('|');
        return bar < 0 ? new String[] {"", cell} : new String[] {cell.substring(0, bar), cell.substring(bar + 1)};
    }

    /** Odpowiednik jako jeden tekst: "yo|tengo" -> "yo tengo", "j'|ai" -> "j'ai". */
    private static String phrase(String cell) {
        String[] parts = split(cell);
        return parts[0].isEmpty() || parts[0].endsWith("'") ? parts[0] + parts[1] : parts[0] + " " + parts[1];
    }

    private static String url(String mediaPath, String mediaBaseUrl) {
        return mediaPath == null ? null : mediaBaseUrl + mediaPath;
    }
}
