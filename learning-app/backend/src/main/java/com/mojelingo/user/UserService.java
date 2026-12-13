package com.mojelingo.user;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional
    public UserMeDto setLastCourse(User user, String courseId) {
        user.setLastCourseId(courseId);
        User saved = userRepository.save(user);
        return new UserMeDto(saved.getUsername(), saved.getLastCourseId());
    }
}
