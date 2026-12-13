package com.mojelingo.gamification;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mojelingo.user.CurrentUser;

@RestController
@RequestMapping("/api/streak")
public class StreakController {

    private final StreakService streakService;
    private final CurrentUser currentUser;

    public StreakController(StreakService streakService, CurrentUser currentUser) {
        this.streakService = streakService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public StreakDto streak() {
        return streakService.streak(currentUser.require());
    }
}
