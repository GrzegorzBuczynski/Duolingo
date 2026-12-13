package com.mojelingo.user;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final CurrentUser currentUser;

    public UserController(UserService userService, CurrentUser currentUser) {
        this.userService = userService;
        this.currentUser = currentUser;
    }

    @GetMapping("/me")
    public UserMeDto me() {
        User user = currentUser.require();
        return new UserMeDto(user.getUsername(), user.getLastCourseId());
    }

    @PutMapping("/me/last-course")
    public UserMeDto setLastCourse(@RequestBody SaveLastCourseRequest request) {
        return userService.setLastCourse(currentUser.require(), request.courseId());
    }
}
