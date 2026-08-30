package com.mojelingo.progress;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.user.User;
import com.mojelingo.user.UserRepository;

@Service
public class ProgressService {

    private final ProgressRepository progressRepository;
    private final UserRepository userRepository;

    public ProgressService(ProgressRepository progressRepository, UserRepository userRepository) {
        this.progressRepository = progressRepository;
        this.userRepository = userRepository;
    }

    public List<ProgressDto> getProgress(String username) {
        User user = findUser(username);
        return progressRepository.findByUserId(user.getId()).stream()
                .map(ProgressService::toDto)
                .toList();
    }

    @Transactional
    public ProgressDto save(String username, SaveProgressRequest request) {
        User user = findUser(username);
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
    public void reset(String username) {
        progressRepository.deleteByUserId(findUser(username).getId());
    }

    private User findUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak użytkownika"));
    }

    private static ProgressDto toDto(Progress p) {
        return new ProgressDto(p.getCourseId(), p.getLessonId(), p.isCompleted(), p.getAccuracy());
    }
}
