import { useParams } from 'react-router-dom'
import { useBack } from '../hooks/useBack'
import VerbView from '../components/verbs/VerbView'

/** Czasownik z listy trybu Czasowniki. */
export default function VerbPage() {
  const { courseId, verbId } = useParams()
  return <VerbView courseId={courseId} verbId={verbId} onBack={useBack(`/c/${courseId}/verbs`)} />
}
