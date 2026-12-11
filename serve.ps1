# Small local server for previewing the app on this computer (no installs needed).
param([int]$Port = 5173)

$root = [IO.Path]::GetFullPath($PSScriptRoot)
$types = @{
  '.html' = 'text/html; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'
  '.png' = 'image/png'
  '.webp' = 'image/webp'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
}

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Pump is running at http://localhost:$Port/  (Ctrl+C to stop)"

while ($listener.IsListening) {
  $context = $listener.GetContext()
  try {
    $path = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
    if (-not $path) { $path = 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $path))
    $ext = [IO.Path]::GetExtension($file)
    # serve only known file types from inside the app folder
    if ($file.StartsWith($root + '\') -and $types.ContainsKey($ext) -and (Test-Path -LiteralPath $file -PathType Leaf)) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $context.Response.ContentType = $types[$ext]
      $context.Response.Headers.Add('Cache-Control', 'no-store')
      $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
      $context.Response.StatusCode = 404
    }
  } catch {
    Write-Host $_
  } finally {
    $context.Response.Close()
  }
}
