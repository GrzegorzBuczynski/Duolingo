// Miejsce zgloszenia bledu - zbierane automatycznie i wysylane razem ze zgloszeniem

export const KINDS = {
  ui: 'Błąd interfejsu',
  audio: 'Błąd wymowy',
  typo: 'Literówka',
  other: 'Inny błąd',
}

const MAX_TASK = 2500 // backend przyjmuje do 6000 znakow calosci
const MAX_FIELD = 300

const short = (value, max = MAX_FIELD) => {
  const text = typeof value === 'string' ? value : JSON.stringify(value) ?? ''
  return text.length > max ? `${text.slice(0, max)}…` : text
}

/** Pelna tresc zadania bez map nagran kafelkow (dlugie, wynikaja ze slow). */
const taskText = ({ tileAudio, blockAudio, ...task }) => short(task, MAX_TASK)

/**
 * place - nazwa ekranu, np. "Lekcja · Dom"; number - ktore zadanie z kolei; question - tresc widoczna na ekranie;
 * task - obiekt zadania/karty/zdania (razem z nagraniem); answer - biezaca odpowiedz uzytkownika.
 */
export function reportContext({ place, number, question, task, answer }) {
  const context = {
    place: short(place ?? ''),
    path: short(window.location.pathname + window.location.search),
    course: window.location.pathname.match(/^\/c\/([^/]+)/)?.[1],
    number,
    question: question ? short(question) : undefined,
    answer: answer == null ? undefined : short(answer),
    task: task ? taskText(task) : undefined,
    app: __APP_VERSION__,
    screen: `${window.innerWidth}×${window.innerHeight}`,
    browser: short(navigator.userAgent),
  }
  return Object.fromEntries(Object.entries(context).filter(([, value]) => value !== undefined && value !== ''))
}
