import { Link } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'

/** Logowanie - etap 3 (konta). Na razie wszyscy korzystaja z konta demo. */
export default function Login() {
  return (
    <AppShell variant="bare">
      <div className="empty">
        <p>Logowanie pojawi się w kolejnym etapie.</p>
        <Link to="/">Przejdź do nauki</Link>
      </div>
    </AppShell>
  )
}
