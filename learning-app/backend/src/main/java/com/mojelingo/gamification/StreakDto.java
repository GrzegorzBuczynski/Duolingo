package com.mojelingo.gamification;

import java.time.LocalDate;
import java.util.List;

/**
 * Pasmo nauki i biezacy tydzien (poniedzialek-niedziela).
 * nextFreezeIn - ile dni nauki do kolejnego zamrozenia (null, gdy zapas jest pelny).
 */
public record StreakDto(int streak, int freezes, int maxFreezes, Integer nextFreezeIn, int minCards, List<Day> week) {

    public enum State {
        /** nauka zaliczona */ DONE,
        /** opuszczony, uratowany zamrozeniem */ FROZEN,
        /** opuszczony */ MISSED,
        /** dzis, jeszcze bez nauki */ TODAY,
        /** dopiero bedzie */ FUTURE
    }

    public record Day(LocalDate date, State state) {
    }
}
