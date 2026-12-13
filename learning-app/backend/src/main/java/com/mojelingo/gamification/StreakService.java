package com.mojelingo.gamification;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.IntStream;

import org.springframework.stereotype.Service;

import com.mojelingo.gamification.StreakDto.Day;
import com.mojelingo.gamification.StreakDto.State;
import com.mojelingo.user.User;

/** Zapis aktywnosci dnia i pasmo nauki (wspolne dla wszystkich kursow; reset kursu go nie zmienia). */
@Service
public class StreakService {

    /** Tyle odpowiedzi na kartach (fiszki, pary, wpisywanie) zalicza dzien bez ukonczonej lekcji. */
    static final int MIN_CARDS = 10;

    private final ActivityRepository activityRepository;
    private final Clock clock;

    public StreakService(ActivityRepository activityRepository, Clock clock) {
        this.activityRepository = activityRepository;
        this.clock = clock;
    }

    /** Ukonczona lekcja, opowiesc albo sluchanie. */
    public void recordLesson(User user) {
        activityRepository.add(user.getId(), LocalDate.now(clock), 1, 0);
    }

    public void recordCard(User user) {
        activityRepository.add(user.getId(), LocalDate.now(clock), 0, 1);
    }

    public StreakDto streak(User user) {
        LocalDate today = LocalDate.now(clock);
        List<LocalDate> studyDays = activityRepository.findStudyDays(user.getId(), MIN_CARDS);
        StreakCalculator.Result result = StreakCalculator.calculate(studyDays, today);
        Integer nextFreezeIn = result.freezes() >= StreakCalculator.MAX_FREEZES ? null
                : StreakCalculator.DAYS_PER_FREEZE - result.streak() % StreakCalculator.DAYS_PER_FREEZE;

        Set<LocalDate> studied = new HashSet<>(studyDays);
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<Day> week = IntStream.range(0, 7).mapToObj(monday::plusDays)
                .map(day -> new Day(day, state(day, today, studied, result.frozen())))
                .toList();
        return new StreakDto(result.streak(), result.freezes(), StreakCalculator.MAX_FREEZES, nextFreezeIn,
                MIN_CARDS, week);
    }

    private static State state(LocalDate day, LocalDate today, Set<LocalDate> studied, Set<LocalDate> frozen) {
        if (studied.contains(day)) {
            return State.DONE;
        }
        if (day.isAfter(today)) {
            return State.FUTURE;
        }
        if (day.equals(today)) {
            return State.TODAY;
        }
        return frozen.contains(day) ? State.FROZEN : State.MISSED;
    }
}
