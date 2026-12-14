package com.mojelingo.content;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.StoryDto;
import com.mojelingo.content.dto.VerbDto;
import com.mojelingo.content.dto.VerbSummary;

@RestController
@RequestMapping("/api")
public class CourseController {

    private final ContentService contentService;
    private final LessonService lessonService;
    private final StoryService storyService;
    private final VerbService verbService;

    public CourseController(ContentService contentService, LessonService lessonService, StoryService storyService,
            VerbService verbService) {
        this.contentService = contentService;
        this.lessonService = lessonService;
        this.storyService = storyService;
        this.verbService = verbService;
    }

    @GetMapping("/courses")
    public List<CourseDto> getCourses() {
        return contentService.getCourses();
    }

    @GetMapping("/courses/{courseId}/lessons/{lessonId}")
    public LessonDto getLesson(@PathVariable String courseId, @PathVariable String lessonId) {
        return lessonService.getLesson(courseId, lessonId);
    }

    @GetMapping("/courses/{courseId}/stories/{storyId}")
    public StoryDto getStory(@PathVariable String courseId, @PathVariable String storyId) {
        return storyService.getStory(courseId, storyId);
    }

    @GetMapping("/courses/{courseId}/verbs")
    public List<VerbSummary> getVerbs(@PathVariable String courseId) {
        return verbService.getVerbs(courseId);
    }

    @GetMapping("/courses/{courseId}/verbs/{verbId}")
    public VerbDto getVerb(@PathVariable String courseId, @PathVariable String verbId) {
        return verbService.getVerb(courseId, verbId);
    }
}
