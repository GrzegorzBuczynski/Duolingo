/**
 * Poziomy slownictwa w kolejnosci trudnosci - ta sama lista co backend content/dto/Levels.java.
 * Podpoziomy (B1.1, B2.1, B2.2) to nadwyzka slow poziomu ponad ok. 1000; opowiesci i listy CEFR maja tylko BASE_LEVELS.
 */
const LEVELS = ['A1', 'A2', 'B1', 'B1.1', 'B2', 'B2.1', 'B2.2', 'C1', 'C2']
const BASE_LEVELS = LEVELS.filter((l) => !l.includes('.'))
const baseLevel = (level) => level.split('.')[0]
/** Przyrostek ID talii poziomu: B1.1 -> b1-1 (bez kropki - adres z kropka dev serwer bierze za plik). */
const levelSuffix = (level) => level.toLowerCase().replace('.', '-')

module.exports = { LEVELS, BASE_LEVELS, baseLevel, levelSuffix }
