package com.mojelingo.progress;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mojelingo.user.User;

@Service
public class ProgressService {

    private final ProgressRepository progressRepository;

    public ProgressService(ProgressRepository progressRepository) {
        this.progressRepository = progressRepository;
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
        return toDto(progressRepository.save(entry));
    }

    @Transactional
    public void reset(User user) {
        progressRepository.deleteByUserId(user.getId());
    }

    private static ProgressDto toDto(Progress p) {
        return new ProgressDto(p.getCourseId(), p.getLessonId(), p.isCompleted(), p.getAccuracy());
    }
}
