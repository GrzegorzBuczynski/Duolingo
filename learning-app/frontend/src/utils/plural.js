/** Polska odmiana po liczebniku: plural(5, 'fiszka', 'fiszki', 'fiszek') -> '5 fiszek'. */
export function plural(n, one, few, many) {
  const tens = n % 100
  const units = n % 10
  let word = many
  if (n === 1) word = one
  else if (units >= 2 && units <= 4 && (tens < 12 || tens > 14)) word = few
  return `${n} ${word}`
}
