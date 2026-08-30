package com.mojelingo.content;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.LessonDto;

@RestController
@RequestMapping("/api")
public class CourseController {

    private final ContentService contentService;
    private final LessonService lessonService;

    public CourseController(ContentService contentService, LessonService lessonService) {
        this.contentService = contentService;
        this.lessonService = lessonService;
    }

    @GetMapping("/courses")
    public List<CourseDto> getCourses() {
        return contentService.getCourses();
    }

    @GetMapping("/courses/{courseId}/lessons/{lessonId}")
    public LessonDto getLesson(@PathVariable String courseId, @PathVariable String lessonId) {
        return lessonService.getLesson(courseId, lessonId);
    }
}
