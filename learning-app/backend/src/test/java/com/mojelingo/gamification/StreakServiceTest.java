package com.mojelingo.gamification;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;

import com.mojelingo.gamification.StreakDto.State;
import com.mojelingo.user.User;

class StreakServiceTest {

    private static final LocalDate START = LocalDate.of(2026, 12, 1); // wtorek

    /** Zaliczone dni: START + podane przesuniecia. */
    private static List<LocalDate> days(int... offsets) {
        List<LocalDate> out = new ArrayList<>();
        for (int o : offsets) {
            out.add(START.plusDays(o));
        }
        return out;
    }

    private static List<LocalDate> run(int count) {
        return new ArrayList<>(START.datesUntil(START.plusDays(count)).toList());
    }

    private static StreakCalculator.Result calc(List<LocalDate> days, int todayOffset) {
        return StreakCalculator.calculate(days, START.plusDays(todayOffset));
    }

    @Test
    void noStudyMeansNoStreak() {
        assertEquals(new StreakCalculator.Result(0, 0, Set.of()), calc(List.of(), 5));
    }

    @Test
    void todayWithoutStudyDoesNotBreakStreakYet() {
        assertEquals(3, calc(days(0, 1, 2), 3).streak());
        assertEquals(4, calc(days(0, 1, 2, 3), 3).streak());
    }

    @Test
    void missedDayWithoutFreezeResetsStreak() {
        assertEquals(0, calc(days(0, 1, 2), 4).streak());
        assertEquals(1, calc(days(0, 1, 2, 4), 4).streak());
    }

    @Test
    void everySevenDaysEarnFreezeUpToLimit() {
        assertEquals(0, calc(run(6), 5).freezes());
        assertEquals(1, calc(run(7), 6).freezes());
        assertEquals(2, calc(run(14), 13).freezes());
        assertEquals(2, calc(run(28), 27).freezes());
    }

    @Test
    void freezeIsUsedAutomaticallyAndKeepsStreak() {
        List<LocalDate> days = run(7);
        days.add(START.plusDays(8)); // dzien 7 opuszczony
        StreakCalculator.Result result = calc(days, 8);
        assertEquals(8, result.streak());
        assertEquals(0, result.freezes());
        assertEquals(Set.of(START.plusDays(7)), result.frozen());
    }

    @Test
    void twoMissedDaysNeedTwoFreezes() {
        assertEquals(0, calc(run(7), 9).streak());
        StreakCalculator.Result result = calc(run(14), 16);
        assertEquals(14, result.streak());
        assertEquals(Set.of(START.plusDays(14), START.plusDays(15)), result.frozen());
    }

    @Test
    void weekShowsStateOfEachDayInPolishTime() {
        // 2026-12-09 23:30 UTC = czwartek 10.12 w Polsce; tydzien od poniedzialku 7.12
        Clock clock = Clock.fixed(Instant.parse("2026-12-09T23:30:00Z"), ZoneId.of("Europe/Warsaw"));
        List<LocalDate> days = run(7); // 1-7.12
        days.add(LocalDate.of(2026, 12, 9));
        ActivityRepository repo = mock(ActivityRepository.class);
        when(repo.findStudyDays(any(), anyInt())).thenReturn(days);
        StreakDto dto = new StreakService(repo, clock).streak(mock(User.class));

        assertEquals(LocalDate.of(2026, 12, 7), dto.week().get(0).date());
        assertEquals(List.of(State.DONE, State.FROZEN, State.DONE, State.TODAY, State.FUTURE, State.FUTURE,
                State.FUTURE), dto.week().stream().map(StreakDto.Day::state).toList());
        assertEquals(8, dto.streak());
        assertEquals(6, dto.nextFreezeIn());
    }

    @Test
    void fullStockHasNoNextFreeze() {
        Clock clock = Clock.fixed(START.plusDays(13).atTime(12, 0).atZone(ZoneId.of("Europe/Warsaw")).toInstant(),
                ZoneId.of("Europe/Warsaw"));
        ActivityRepository repo = mock(ActivityRepository.class);
        when(repo.findStudyDays(any(), anyInt())).thenReturn(run(14));
        assertNull(new StreakService(repo, clock).streak(mock(User.class)).nextFreezeIn());
    }
}
