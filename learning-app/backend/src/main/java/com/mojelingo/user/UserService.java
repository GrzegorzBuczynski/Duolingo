package com.mojelingo.user;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public UserMeDto getMe(String username) {
        User user = findUser(username);
        return new UserMeDto(user.getUsername(), user.getLastCourseId());
    }

    @Transactional
    public UserMeDto setLastCourse(String username, String courseId) {
        User user = findUser(username);
        user.setLastCourseId(courseId);
        User saved = userRepository.save(user);
        return new UserMeDto(saved.getUsername(), saved.getLastCourseId());
    }

    private User findUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak użytkownika"));
    }
}
