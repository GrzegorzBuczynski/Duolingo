package com.mojelingo.progress;

import java.util.List;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mojelingo.user.CurrentUser;

@RestController
@RequestMapping("/api/progress")
public class ProgressController {

    private final ProgressService progressService;
    private final CurrentUser currentUser;

    public ProgressController(ProgressService progressService, CurrentUser currentUser) {
        this.progressService = progressService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public List<ProgressDto> getProgress() {
        return progressService.getProgress(currentUser.require());
    }

    @PutMapping
    public ProgressDto saveProgress(@RequestBody SaveProgressRequest request) {
        return progressService.save(currentUser.require(), request);
    }

    @DeleteMapping
    public void resetProgress() {
        progressService.reset(currentUser.require());
    }
}

