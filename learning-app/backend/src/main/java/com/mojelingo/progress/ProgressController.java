package com.mojelingo.progress;

import java.util.List;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mojelingo.user.DemoUserInitializer;
@RestController
@RequestMapping("/api/progress")
public class ProgressController {

    private final ProgressService progressService;
    public ProgressController(ProgressService progressService) {
        this.progressService = progressService;
    }

    @GetMapping
    public List<ProgressDto> getProgress() {
        return progressService.getProgress(DemoUserInitializer.DEMO_USERNAME);
    }

    @PutMapping
    public ProgressDto saveProgress(@RequestBody SaveProgressRequest request) {
        return progressService.save(DemoUserInitializer.DEMO_USERNAME, request);
    }

    @DeleteMapping
    public void resetProgress() {
        progressService.reset(DemoUserInitializer.DEMO_USERNAME);
    }
}

