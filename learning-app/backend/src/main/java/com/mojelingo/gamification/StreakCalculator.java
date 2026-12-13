package com.mojelingo.gamification;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Pasmo nauki wyliczane od pierwszego dnia nauki: kazdy zaliczony dzien +1, co DAYS_PER_FREEZE dni pasma
 * jedno zamrozenie (najwyzej MAX_FREEZES w zapasie). Opuszczony dzien zuzywa zamrozenie (pasmo stoi w miejscu),
 * a bez zamrozen zeruje pasmo. Dzisiejszy dzien bez nauki jeszcze niczego nie psuje.
 */
final class StreakCalculator {

    static final int DAYS_PER_FREEZE = 7;
    static final int MAX_FREEZES = 2;

    /** frozen - dni uratowane zamrozeniem. */
    record Result(int streak, int freezes, Set<LocalDate> frozen) {
    }

    private StreakCalculator() {
    }

    /** studyDays - zaliczone dni rosnaco. */
    static Result calculate(List<LocalDate> studyDays, LocalDate today) {
        int streak = 0;
        int freezes = 0;
        Set<LocalDate> frozen = new HashSet<>();
        if (studyDays.isEmpty()) {
            return new Result(streak, freezes, frozen);
        }
        Set<LocalDate> studied = new HashSet<>(studyDays);
        for (LocalDate day = studyDays.get(0); !day.isAfter(today); day = day.plusDays(1)) {
            if (studied.contains(day)) {
                streak++;
                if (streak % DAYS_PER_FREEZE == 0 && freezes < MAX_FREEZES) {
                    freezes++;
                }
            } else if (day.equals(today) || streak == 0) {
                continue;
            } else if (freezes > 0) {
                freezes--;
                frozen.add(day);
            } else {
                streak = 0;
            }
        }
        return new Result(streak, freezes, frozen);
    }
}
