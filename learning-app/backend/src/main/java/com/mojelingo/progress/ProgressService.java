package com.mojelingo.progress;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mojelingo.content.ContentService;
import com.mojelingo.content.dto.DeckSummary;
import com.mojelingo.flashcards.DeckProgressRepository;
import com.mojelingo.flashcards.FlashcardStateRepository;
import com.mojelingo.gamification.StreakService;
import com.mojelingo.user.User;

@Service
public class ProgressService {

    private final ProgressRepository progressRepository;
    private final FlashcardStateRepository flashcardStateRepository;
    private final DeckProgressRepository deckProgressRepository;
    private final ContentService contentService;
    private final StreakService streakService;

    public ProgressService(ProgressRepository progressRepository, FlashcardStateRepository flashcardStateRepository,
            DeckProgressRepository deckProgressRepository, ContentService contentService,
            StreakService streakService) {
        this.progressRepository = progressRepository;
        this.flashcardStateRepository = flashcardStateRepository;
        this.deckProgressRepository = deckProgressRepository;
        this.contentService = contentService;
        this.streakService = streakService;
    }

    public List<ProgressDto> getProgress(User user) {
        return progressRepository.findByUserId(user.getId()).stream()
                .map(ProgressService::toDto)
                .toList();
    }

    @Transactional
    public ProgressDto save(User user, SaveProgressRequest request) {
        Progress entry = progressRepository
                .findByUserIdAndCourseIdAndLessonId(user.getId(), request.courseId(), request.lessonId())
                .orElseGet(() -> {
                    Progress p = new Progress();
                    p.setUser(user);
                    p.setCourseId(request.courseId());
                    p.setLessonId(request.lessonId());
                    return p;
                });
        entry.setCompleted(request.completed());
        entry.setAccuracy(request.accuracy());
        if (request.completed() && !request.restored()) {
            streakService.recordLesson(user);
        }
        return toDto(progressRepository.save(entry));
    }

    /** Caly postep uzytkownika w jednym kursie: lekcje i opowiesci, fiszki/pary i wpisywanie (stany kart i przebiegi talii). */
    @Transactional
    public void resetCourse(User user, String courseId) {
        List<String> deckIds = contentService.findCourse(courseId).decks().stream().map(DeckSummary::id).toList();
        progressRepository.deleteByUserIdAndCourseId(user.getId(), courseId);
        flashcardStateRepository.deleteByUserIdAndCourseId(user.getId(), courseId);
        deckProgressRepository.deleteByUserIdAndDeckIdIn(user.getId(), deckIds);
    }

    private static ProgressDto toDto(Progress p) {
        return new ProgressDto(p.getCourseId(), p.getLessonId(), p.isCompleted(), p.getAccuracy());
    }
}
