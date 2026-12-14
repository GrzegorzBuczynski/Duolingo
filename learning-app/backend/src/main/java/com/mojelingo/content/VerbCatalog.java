package com.mojelingo.content;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Component;

import com.mojelingo.content.dto.Levels;
import com.mojelingo.content.dto.VerbSummary;

import jakarta.annotation.PostConstruct;

/** Lista czasownikow (content/verbs/index.json) i nazwy czasow (tenses.json), wczytane raz przy starcie. */
@Component
public class VerbCatalog {

    static final String DIR = ContentService.CONTENT_DIR + "verbs/";

    /** Wpis listy: id, level i bezokolicznik w kazdym jezyku (brak klucza - jezyk bez tego czasownika). */
    record Index(List<Map<String, String>> verbs) {
    }

    record TenseName(String slot, String name, String label) {
    }

    record TenseNames(List<TenseName> en, List<TenseName> es, List<TenseName> fr) {
        List<TenseName> of(String lang) {
            List<TenseName> list = switch (lang) {
                case "en" -> en;
                case "es" -> es;
                case "fr" -> fr;
                default -> null;
            };
            return list == null ? List.of() : list;
        }
    }

    private final JsonLoader jsonLoader;
    private List<Map<String, String>> verbs = List.of();
    private TenseNames tenses = new TenseNames(null, null, null);

    public VerbCatalog(JsonLoader jsonLoader) {
        this.jsonLoader = jsonLoader;
    }

    @PostConstruct
    void load() {
        if (jsonLoader.exists(DIR + "index.json")) {
            verbs = jsonLoader.read(DIR + "index.json", Index.class).verbs();
            tenses = jsonLoader.read(DIR + "tenses.json", TenseNames.class);
        }
    }

    List<TenseName> tenses(String lang) {
        return tenses.of(lang);
    }

    /** Czasowniki pary jezykow od najlatwiejszych; pusta lista dla kursu niejezykowego. */
    public List<VerbSummary> list(String lang, String sourceLang) {
        return lang == null || sourceLang == null || lang.equals(sourceLang) ? List.of() : pair(verbs, lang, sourceLang);
    }

    /** Ten sam bezokolicznik w jezyku nauki (inne pojecie, np. "to want" = chciec, kochac) - raz, z nizszego poziomu. */
    static List<VerbSummary> pair(List<Map<String, String>> verbs, String lang, String sourceLang) {
        Map<String, VerbSummary> unique = new LinkedHashMap<>();
        verbs.stream()
                .filter(v -> v.get(lang) != null && v.get(sourceLang) != null)
                .sorted(Comparator.comparingInt(v -> Levels.rank(v.get("level"))))
                .forEach(v -> unique.putIfAbsent(v.get(lang).toLowerCase(Locale.ROOT),
                        new VerbSummary(v.get("id"), v.get("level"), v.get(lang), v.get(sourceLang))));
        return List.copyOf(unique.values());
    }
}
