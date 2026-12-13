// Jeden odtwarzacz na aplikacje - nowe nagranie zatrzymuje poprzednie
let current = null

export function playAudio(url) {
  stopAudio()
  if (!url) return
  current = new Audio(url)
  current.play().catch(() => {
    // przegladarka moze zablokowac odtwarzanie bez interakcji uzytkownika - przycisk zadziala recznie
  })
}

export function stopAudio() {
  if (current) {
    current.pause()
    current = null
  }
}
