package com.mojelingo.feedback;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.fasterxml.jackson.databind.JsonNode;
import com.mojelingo.user.CurrentUser;

/** Uwagi i zgloszenia bledow; /all/** tylko wlasciciel (rola OWNER, regula w SecurityConfig). */
@RestController
@RequestMapping("/api/feedback")
public class FeedbackController {

    public record NoteRequest(String text) {
    }

    /**
     * kind: ui | audio | typo | other; context - obiekt JSON zebrany automatycznie przez frontend;
     * target - czego dotyczy (np. adres nagrania), zeby nie przyjmowac dwa razy tego samego; moze go nie byc.
     */
    public record ReportRequest(String kind, String text, JsonNode context, String target) {
    }

    private final FeedbackService service;
    private final CurrentUser currentUser;

    public FeedbackController(FeedbackService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping
    public FeedbackService.MyFeedback mine() {
        return service.mine(currentUser.require());
    }

    @PutMapping("/note")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void saveNote(@RequestBody NoteRequest body) {
        service.saveNote(currentUser.require(), body.text());
    }

    @PostMapping("/reports")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void report(@RequestBody ReportRequest body) {
        service.report(currentUser.require(), body.kind(), body.text(), body.context(), body.target());
    }

    @DeleteMapping("/reports/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void withdraw(@PathVariable long id) {
        service.withdraw(currentUser.require(), id);
    }

    @GetMapping("/all")
    public List<FeedbackDto> all() {
        return service.all();
    }

    @PutMapping("/all/{id}/done")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markDone(@PathVariable long id) {
        service.markDone(id);
    }

    @PutMapping("/all/{id}/rejected")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reject(@PathVariable long id) {
        service.reject(id);
    }

    @DeleteMapping("/all/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(id);
    }
}
