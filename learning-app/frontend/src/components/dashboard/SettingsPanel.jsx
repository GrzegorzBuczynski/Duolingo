import { useRef } from 'react'
import { exportToFile, applyImport } from '../../state/progressFile'
import { resetProgress } from '../../api/progressApi'

export default function SettingsPanel({ progress, settings, onChanged }) {
  const importRef = useRef(null)

  function handleExport() {
    exportToFile(progress, settings)
  }

  async function handleImportFile(event) {
    const file = event.target.files[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      await applyImport(data)
      onChanged()
      alert('Wczytano pomyślnie!')
    } catch (err) {
      alert('Błąd wczytywania pliku JSON')
    }
    event.target.value = ''
  }

  async function handleReset() {
    await resetProgress()
    onChanged()
  }

  return (
    <div>
      <div className="settings-actions">
        <button className="btn" onClick={handleExport}>Eksport</button>
        <button className="btn" onClick={() => importRef.current?.click()}>Import</button>
        <input
          ref={importRef}
          type="file"
          accept="application/json"
          hidden
          onChange={handleImportFile}
        />
        <button className="btn danger" onClick={handleReset}>Reset postępu</button>
      </div>
    </div>
  )
}
