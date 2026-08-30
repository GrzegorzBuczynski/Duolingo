/**
 * Wspolny szkielet widokow: kontener + topbar + przewijalny obszar tresci.
 * Kazda strona przekazuje tylko zawartosc topbara i panelu -
 * struktura istnieje w jednym miejscu, wiec nie moze sie rozjechac.
 */
export default function AppShell({ topbarContent, children }) {
  return (
    <div className="container">
      <div className="header"><strong>MojeLingo</strong></div>
      <div className="topbar">
        <div className="topbar-content">{topbarContent}</div>
      </div>
      <section id="view" className="panel">{children}</section>
    </div>
  )
}
