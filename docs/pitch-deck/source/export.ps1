param([string]$Pptx, [string]$Pdf, [string]$PngDir)
$ErrorActionPreference = 'Stop'
$app = New-Object -ComObject PowerPoint.Application
try {
  # ReadOnly, no title, no window
  $deck = $app.Presentations.Open($Pptx, $true, $false, $false)
  $deck.SaveAs($Pdf, 32)
  if ($PngDir) {
    New-Item -ItemType Directory -Force $PngDir | Out-Null
    Get-ChildItem $PngDir -Filter *.png | Remove-Item -Confirm:$false
    $i = 0
    foreach ($s in $deck.Slides) { $i++; $s.Export((Join-Path $PngDir ("slide-{0:d2}.png" -f $i)), 'PNG', 1600, 900) }
  }
  Write-Output ("slides: " + $deck.Slides.Count)
  $deck.Close()
} finally {
  $app.Quit()
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app)
}
