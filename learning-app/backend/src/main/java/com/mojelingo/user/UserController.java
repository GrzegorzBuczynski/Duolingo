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

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    public UserMeDto me() {
        return userService.getMe(DemoUserInitializer.DEMO_USERNAME);
    }

    @PutMapping("/me/last-course")
    public UserMeDto setLastCourse(@RequestBody SaveLastCourseRequest request) {
        return userService.setLastCourse(DemoUserInitializer.DEMO_USERNAME, request.courseId());
    }
}
