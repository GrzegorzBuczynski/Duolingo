# tts.ps1 - Windows TTS (System.Speech) dla tools/tts.js: lista glosow (-List) albo pliki WAV (-Jobs <json>).
# Jobs: tablica {text, voice, rate (-10..10), out (sciezka .wav)}.
param(
  [Parameter(ParameterSetName = 'Jobs', Mandatory = $true)][string]$Jobs,
  [Parameter(ParameterSetName = 'List')][switch]$List
)

$ErrorActionPreference = 'Stop'

try {
  Add-Type -AssemblyName System.Speech
  $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer

  if ($List) {
    foreach ($v in $synth.GetInstalledVoices()) {
      [Console]::Out.WriteLine("$($v.VoiceInfo.Name)|$($v.VoiceInfo.Culture.Name)")
    }
  }
  else {
    $items = Get-Content -Raw -Encoding UTF8 $Jobs | ConvertFrom-Json
    foreach ($item in $items) {
      $synth.SelectVoice($item.voice)
      $synth.Rate = [int]$item.rate
      $synth.SetOutputToWaveFile($item.out)
      $synth.Speak($item.text)
      $synth.SetOutputToNull()
    }
  }
  $synth.Dispose()
}
catch {
  [Console]::Error.WriteLine("TTS: $($_.Exception.Message)")
  try { if ($synth) { $synth.Dispose() } } catch {}
  exit 1
}
