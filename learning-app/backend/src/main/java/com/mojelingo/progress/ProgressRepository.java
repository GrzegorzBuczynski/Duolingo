package com.mojelingo.progress;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ProgressRepository extends JpaRepository<Progress, Long> {

    List<Progress> findByUserId(Long userId);

    Optional<Progress> findByUserIdAndCourseIdAndLessonId(Long userId, String courseId, String lessonId);

    void deleteByUserIdAndCourseId(Long userId, String courseId);

    @Query("select distinct p.courseId from Progress p where p.user.id = :userId")
    List<String> findCourseIdsByUserId(Long userId);
}
