# icons.ps1 - ikony aplikacji (PWA) do frontend/public: zielony kwadrat z napisem "ML".
# Uzycie (z learning-app): powershell -ExecutionPolicy Bypass -File tools/icons.ps1
# maskable: tlo na cala powierzchnie i mniejszy napis (system przycina do kola/ksztaltu ikony).
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\frontend\public'
New-Item -ItemType Directory -Force $out | Out-Null
$green = [System.Drawing.ColorTranslator]::FromHtml('#58cc02')

function New-Icon([int]$size, [string]$name, [bool]$maskable) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.Clear([System.Drawing.Color]::Transparent)
  $brush = New-Object System.Drawing.SolidBrush $green
  if ($maskable) {
    $g.FillRectangle($brush, 0, 0, $size, $size)
    $fontSize = $size * 0.30
  } else {
    # zaokraglony kwadrat
    $r = [int]($size * 0.22)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc(0, 0, 2 * $r, 2 * $r, 180, 90)
    $path.AddArc($size - 2 * $r, 0, 2 * $r, 2 * $r, 270, 90)
    $path.AddArc($size - 2 * $r, $size - 2 * $r, 2 * $r, 2 * $r, 0, 90)
    $path.AddArc(0, $size - 2 * $r, 2 * $r, 2 * $r, 90, 90)
    $path.CloseFigure()
    $g.FillPath($brush, $path)
    $fontSize = $size * 0.42
  }
  $font = New-Object System.Drawing.Font 'Segoe UI', $fontSize, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $fmt = New-Object System.Drawing.StringFormat
  $fmt.Alignment = 'Center'
  $fmt.LineAlignment = 'Center'
  $rect = New-Object System.Drawing.RectangleF 0, ($size * 0.03), $size, $size
  $g.DrawString('ML', $font, [System.Drawing.Brushes]::White, $rect, $fmt)
  $bmp.Save((Join-Path $out $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

New-Icon 192 'icon-192.png' $false
New-Icon 512 'icon-512.png' $false
New-Icon 512 'icon-maskable-512.png' $true
New-Icon 180 'apple-touch-icon.png' $true
New-Icon 48 'favicon.png' $false
Write-Output "Ikony zapisane w $out"
