package com.mojelingo.progress;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ProgressRepository extends JpaRepository<Progress, Long> {

    List<Progress> findByUserId(Long userId);

    Optional<Progress> findByUserIdAndCourseIdAndLessonId(Long userId, String courseId, String lessonId);

    void deleteByUserId(Long userId);
}
