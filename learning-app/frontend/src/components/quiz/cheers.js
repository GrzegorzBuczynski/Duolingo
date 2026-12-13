/** Doping po poprawnej odpowiedzi - losowany, bez powtorzenia tego samego dwa razy z rzedu. */
export const CHEERS = [
  'Brawo! 🎉',
  'Świetna robota!',
  'Dobra robota!',
  'Super, tak trzymaj!',
  'Rewelacja!',
  'Doskonale!',
  'Idzie Ci świetnie!',
  'Mistrzostwo! 🏆',
  'Strzał w dziesiątkę! 🎯',
  'Pięknie!',
  'Jesteś w formie! 💪',
  'Ekstra, lecisz dalej!',
]

let last = null

export function randomCheer() {
  const pool = CHEERS.filter((c) => c !== last)
  last = pool[Math.floor(Math.random() * pool.length)]
  return last
}
