package com.mojelingo.user;

import java.util.List;
import java.util.TreeSet;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mojelingo.flashcards.FlashcardStateRepository;
import com.mojelingo.progress.ProgressRepository;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final FlashcardStateRepository flashcardStateRepository;
    private final ProgressRepository progressRepository;

    public UserService(UserRepository userRepository, FlashcardStateRepository flashcardStateRepository,
            ProgressRepository progressRepository) {
        this.userRepository = userRepository;
        this.flashcardStateRepository = flashcardStateRepository;
        this.progressRepository = progressRepository;
    }

    @Transactional(readOnly = true)
    public UserMeDto me(User user) {
        return new UserMeDto(user.getUsername(), user.getLastCourseId(), startedCourses(user), user.getRole());
    }

    @Transactional
    public UserMeDto setLastCourse(User user, String courseId) {
        user.setLastCourseId(courseId);
        return me(userRepository.save(user));
    }

    private List<String> startedCourses(User user) {
        TreeSet<String> ids = new TreeSet<>(flashcardStateRepository.findCourseIdsByUserId(user.getId()));
        ids.addAll(progressRepository.findCourseIdsByUserId(user.getId()));
        return List.copyOf(ids);
    }
}
