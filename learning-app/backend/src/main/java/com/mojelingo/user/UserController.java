package com.mojelingo.user;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.fasterxml.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final PreferencesService preferencesService;
    private final CurrentUser currentUser;

    public UserController(UserService userService, PreferencesService preferencesService, CurrentUser currentUser) {
        this.userService = userService;
        this.preferencesService = preferencesService;
        this.currentUser = currentUser;
    }

    @GetMapping("/me")
    public UserMeDto me() {
        return userService.me(currentUser.require());
    }

    @PutMapping("/me/last-course")
    public UserMeDto setLastCourse(@RequestBody SaveLastCourseRequest request) {
        return userService.setLastCourse(currentUser.require(), request.courseId());
    }

    /** Ustawienia i przypiete talie konta; 204, gdy jeszcze nic nie zapisano. */
    @GetMapping("/me/preferences")
    public ResponseEntity<JsonNode> preferences() {
        return preferencesService.get(currentUser.require())
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PutMapping("/me/preferences")
    public ResponseEntity<Void> savePreferences(@RequestBody JsonNode data) {
        preferencesService.save(currentUser.require(), data);
        return ResponseEntity.noContent().build();
    }
}
