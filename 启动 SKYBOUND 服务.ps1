$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$rootPrefix = $root.TrimEnd('\') + '\'
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Parse('127.0.0.1'), 8000)
$crlf = [char]13 + [char]10

$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.htm'  = 'text/html; charset=utf-8'
  '.js'   = 'text/javascript; charset=utf-8'
  '.mjs'  = 'text/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.map'  = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.ico'  = 'image/x-icon'
  '.woff' = 'font/woff'
  '.woff2'= 'font/woff2'
  '.txt'  = 'text/plain; charset=utf-8'
}

try {
  $listener.Start()
  Write-Host ''
  Write-Host '[SKYBOUND] Local server started: http://127.0.0.1:8000/' -ForegroundColor Green
  Write-Host '[SKYBOUND] Keep this window open. Press Ctrl+C to stop.'
  Write-Host ''
  while ($listener.Server.IsBound) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) { $client.Close(); continue }

      while (($headerLine = $reader.ReadLine()) -ne $null -and $headerLine -ne '') { }
      $parts = $requestLine.Split(' ')
      $method = $parts[0].ToUpperInvariant()
      $target = $parts[1].Split('?')[0]
      $relative = [System.Uri]::UnescapeDataString($target.TrimStart('/')).Replace('/', '\')
      if ([string]::IsNullOrWhiteSpace($relative)) { $relative = 'index.html' }

      $filePath = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($root, $relative))
      if (-not $filePath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase) -and
          -not $filePath.Equals((Join-Path $root 'index.html'), [System.StringComparison]::OrdinalIgnoreCase)) {
        $status = '403 Forbidden'
        $body = [System.Text.Encoding]::UTF8.GetBytes('403 Forbidden')
        $contentType = 'text/plain; charset=utf-8'
      } elseif (($method -ne 'GET') -and ($method -ne 'HEAD')) {
        $status = '405 Method Not Allowed'
        $body = [System.Text.Encoding]::UTF8.GetBytes('405 Method Not Allowed')
        $contentType = 'text/plain; charset=utf-8'
      } elseif (Test-Path -LiteralPath $filePath -PathType Leaf) {
        $status = '200 OK'
        $body = [System.IO.File]::ReadAllBytes($filePath)
        $extension = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
        $contentType = $mime[$extension]
        if (-not $contentType) { $contentType = 'application/octet-stream' }
      } else {
        $status = '404 Not Found'
        $body = [System.Text.Encoding]::UTF8.GetBytes('404 Not Found')
        $contentType = 'text/plain; charset=utf-8'
      }

      $length = $body.Length
      $headers = 'HTTP/1.1 ' + $status + $crlf + 'Content-Type: ' + $contentType + $crlf + 'Content-Length: ' + $length + $crlf + 'Cache-Control: no-store' + $crlf + 'X-Content-Type-Options: nosniff' + $crlf + 'Connection: close' + $crlf + $crlf
      $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
      $stream.Write($headerBytes, 0, $headerBytes.Length)
      if ($method -ne 'HEAD' -and $body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
      $stream.Flush()
    } catch {
      Write-Host ('[SKYBOUND] Request failed: ' + $_.Exception.Message) -ForegroundColor Yellow
    } finally {
      if ($client) { $client.Close() }
    }
  }
} catch {
  Write-Host ('[SKYBOUND] Server startup failed: ' + $_.Exception.Message) -ForegroundColor Red
  Write-Host 'Port 8000 may already be in use. Close the other service and retry.'
  Read-Host 'Press Enter to exit'
} finally {
  if ($listener) { $listener.Stop() }
}
