# Generates the test recordings in eval/clips.json with Windows text-to-speech.
# Usage (from the project folder):  powershell -ExecutionPolicy Bypass -File eval\make-clips.ps1
# Output: eval\.clips\<id>.wav  (16 kHz mono, git-ignored)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$outDir = Join-Path $root ".clips"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$config = Get-Content (Join-Path $root "clips.json") -Raw | ConvertFrom-Json
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)

foreach ($clip in $config.clips) {
  if ($clip.sameAudioAs) { continue }
  $path = Join-Path $outDir "$($clip.id).wav"
  $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $synth.SelectVoice($clip.voice)
  if ($clip.rate) { $synth.Rate = [int]$clip.rate }
  $synth.SetOutputToWaveFile($path, $format)

  $text = [System.Security.SecurityElement]::Escape($clip.speech)
  if ($clip.ssmlBreaks) { $text = $text -replace "\[break\]", '<break time="2000ms"/>' }
  if ($clip.ssmlProsody -or $clip.ssmlBreaks) {
    $open = ""; $close = ""
    if ($clip.ssmlProsody) {
      $open = "<prosody pitch=`"$($clip.ssmlProsody.pitch)`" rate=`"$($clip.ssmlProsody.rate)`">"; $close = "</prosody>"
    }
    $ssml = "<speak version=`"1.0`" xmlns=`"http://www.w3.org/2001/10/synthesis`" xml:lang=`"en-US`">$open$text$close</speak>"
    $synth.SpeakSsml($ssml)
  } else {
    $synth.Speak($clip.speech)
  }
  $synth.Dispose()
  $kb = [math]::Round((Get-Item $path).Length / 1KB)
  Write-Output "made $($clip.id).wav ($kb KB)"
}
