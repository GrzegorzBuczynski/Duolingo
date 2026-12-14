import { useBack } from '../hooks/useBack'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'

// Uznanie autorstwa wymagane licencjami danych i glosow (aktualizuj przy dodaniu nowego zrodla)
const SOURCES = [
  {
    title: 'Zestaw słownictwa (PL, EN, ES, FR)',
    text: 'Pojęcia z tłumaczeniami opracowane dla MojeLingo, udostępniane na licencji Creative Commons BY-SA 4.0 (także komercyjnie, z podaniem autorstwa i na tych samych warunkach).',
    link: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pl',
  },
  {
    title: 'Poziomy słów (A1–B2)',
    text: 'The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies (Tono Laboratory).',
    link: 'http://www.cefr-j.org/',
  },
  {
    title: 'Odmiana czasowników (EN, ES, FR)',
    text: 'Formy czasowników na podstawie UniMorph (dane z Wikisłownika), licencja Creative Commons BY-SA 3.0; uzupełnione i złożone w czasy dla MojeLingo.',
    link: 'https://unimorph.github.io/',
  },
  {
    title: 'Głos angielski (nagrania)',
    text: 'Piper, głos en_GB-cori-high — na nagraniach LibriVox (Cori Samuel), domena publiczna.',
    link: 'https://github.com/rhasspy/piper',
  },
  {
    title: 'Głos francuski (nagrania)',
    text: 'Piper, głos fr_FR-siwis-medium — na danych SIWIS (Junichi Yamagishi i in.), licencja CC BY 4.0.',
    link: 'https://github.com/rhasspy/piper',
  },
  {
    title: 'Głos hiszpański (nagrania)',
    text: 'Piper, głos es_ES-davefx-medium — licencja CC0.',
    link: 'https://github.com/rhasspy/piper',
  },
]

/** Profil > Zrodla i licencje: uznanie autorstwa danych i glosow uzytych w aplikacji. */
export default function SourcesPage() {
  const back = useBack('/profile')
  return (
    <AppShell topbar={<PageBar title="Źródła i licencje" onBack={back} />}>
      <div className="stack">
        {SOURCES.map((s) => (
          <section key={s.title} className="settings-group">
            <h2>{s.title}</h2>
            <p className="hint source-text">
              {s.text}{' '}
              <a href={s.link} target="_blank" rel="noreferrer">{s.link}</a>
            </p>
          </section>
        ))}
      </div>
    </AppShell>
  )
}
