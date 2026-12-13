package com.mojelingo.auth;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mojelingo.user.CurrentUser;

/** Kody zaproszen - tylko wlasciciel (rola OWNER, regula w SecurityConfig). */
@RestController
@RequestMapping("/api/invites")
public class InviteController {

    /** count - ile kodow, days - waznosc w dniach (null = bez terminu), note - dla kogo. */
    public record GenerateRequest(Integer count, Integer days, String note) {
    }

    public record GenerateResponse(List<String> codes) {
    }

    /** inviteRequired - czy rejestracja wymaga kodu. */
    public record InviteSettings(boolean inviteRequired) {
    }

    private final InviteService inviteService;
    private final CurrentUser currentUser;

    public InviteController(InviteService inviteService, CurrentUser currentUser) {
        this.inviteService = inviteService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public List<InviteService.InviteDto> list() {
        return inviteService.list();
    }

    @PostMapping
    public GenerateResponse generate(@RequestBody GenerateRequest body) {
        int count = body.count() == null ? 1 : body.count();
        return new GenerateResponse(inviteService.generate(currentUser.require(), count, body.days(), body.note()));
    }

    @GetMapping("/settings")
    public InviteSettings settings() {
        return new InviteSettings(inviteService.required());
    }

    @PutMapping("/settings")
    public InviteSettings saveSettings(@RequestBody InviteSettings body) {
        inviteService.setRequired(body.inviteRequired());
        return new InviteSettings(inviteService.required());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> revoke(@PathVariable long id) {
        inviteService.revoke(id);
        return ResponseEntity.noContent().build();
    }
}
