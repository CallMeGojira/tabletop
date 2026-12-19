param([int]$Port = 8765, [switch]$NoBrowser, [switch]$FunctionsOnly, [switch]$LAN, [string]$RecoveryDirectory)
$ErrorActionPreference = 'Stop'
$script:CardSource = 'https://evolve-cdb-765abeab0c65.herokuapp.com/api/cards'
$script:SourceRows = $null
$script:SourceRetrieved = [datetime]::MinValue

function Normalize-CardName($Value) {
    return ([regex]::Replace(([string]$Value).Normalize([Text.NormalizationForm]::FormKC).Replace([char]0x2019,[char]39).Replace([char]0x2018,[char]39).Trim(), '\s+', ' ')).ToLowerInvariant()
}
function Card-Stat($Value) {
    if ($null -eq $Value -or ($Value -is [ValueType] -and [double]$Value -lt 0)) { return '-' }
    return [string]$Value
}
function Convert-CardDefinition($Row) {
    $kind = [string]$Row.kind
    $name = [string]$Row.name
    $suffix = if ($kind -match 'Advanced') { ' (Advanced)' } elseif ($kind -match 'Evolved') { ' (Evolved)' } else { '' }
    $display = if ($suffix -and -not $name.EndsWith($suffix,[StringComparison]::OrdinalIgnoreCase)) { $name + $suffix } else { $name }
    $faces = @()
    if ($Row.alternateDetails -and $Row.alternateDetails.name) {
        $alt = $Row.alternateDetails
        $faces += @{ name=[string]$alt.name; text=[string]$alt.description; cardType=$kind; trait=[string]$alt.trait; cost=(Card-Stat $alt.cost); attack=(Card-Stat $alt.attack); defense=(Card-Stat $alt.defense) }
    }
    return @{
        id=[string]$Row.cardId; number=[string]$Row.cardId; name=$display; officialName=$name
        aliases=@($display); cardType=$kind; class=([string]$Row.classType).Replace('Shadowcraft','Abysscraft')
        trait=[string]$Row.trait; text=[string]$Row.description; cost=(Card-Stat $Row.cost)
        attack=(Card-Stat $Row.attack); defense=(Card-Stat $Row.defense); faces=$faces
        token=($kind -match 'Token'); image=[string]$Row.imgUrl; source=$script:CardSource
        dataOrigin='Automatic lookup: community English catalog; legality/coverage not certified.'; formats=@()
    }
}
function Get-SourceRows {
    if ($null -ne $script:SourceRows -and ([datetime]::UtcNow - $script:SourceRetrieved).TotalMinutes -lt 60) { return $script:SourceRows }
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $response = Invoke-WebRequest -Uri $script:CardSource -UseBasicParsing -TimeoutSec 25 -Headers @{Accept='application/json'}
    if ($response.Content.Length -gt 30000000) { throw 'Card source response too large.' }
    $rows = $response.Content | ConvertFrom-Json
    if ($rows -isnot [array] -or $rows.Count -gt 25000) { throw 'Unsupported card source format.' }
    $script:SourceRows = $rows
    $script:SourceRetrieved = [datetime]::UtcNow
    return $rows
}
function Find-CardDetails($Requested, $Rows) {
    if ($Requested -isnot [array] -or $Requested.Count -lt 1 -or $Requested.Count -gt 300) { throw 'Request 1-300 card identities.' }
    foreach ($item in $Requested) {
        if ($item.name -isnot [string] -or -not $item.name.Trim() -or $item.name.Length -gt 320 -or $item.home -notin @('deck','evolve')) { throw 'Invalid card identity.' }
        if ($null -ne $item.refId -and ($item.refId -isnot [string] -or $item.refId.Length -gt 100)) { throw 'Invalid card printing ID.' }
    }
    if ($null -eq $Rows) { $Rows = @(Get-SourceRows) }
    $byId = @{}; $byName = @{}
    foreach ($row in $Rows) {
        if (-not $row.cardId -or -not $row.name -or -not $row.kind) { continue }
        $id = Normalize-CardName $row.cardId
        $byId[$id] = $row
        $kind = [string]$row.kind
        $cardHome = if ($kind -match 'Evolved|Advanced') { 'evolve' } else { 'deck' }
        $suffix = if ($kind -match 'Advanced') { ' (Advanced)' } elseif ($kind -match 'Evolved') { ' (Evolved)' } else { '' }
        $keys = @((Normalize-CardName $row.name), $id, (Normalize-CardName (([string]$row.name) + $suffix))) | Select-Object -Unique
        foreach ($name in $keys) {
            $key = $cardHome + '|' + $name
            if (-not $byName.ContainsKey($key)) { $byName[$key] = [Collections.Generic.List[object]]::new() }
            $byName[$key].Add($row)
        }
    }
    $found = @{}; $missing = @()
    foreach ($item in $Requested) {
        $cardMatches = @()
        if ($item.refId) {
            $id = Normalize-CardName $item.refId
            if ($byId.ContainsKey($id)) { $cardMatches = @($byId[$id]) }
        } else {
            $key = $item.home + '|' + (Normalize-CardName $item.name)
            if ($byName.ContainsKey($key)) { $cardMatches = @($byName[$key].ToArray()) }
        }
        $definitions = @($cardMatches | ForEach-Object { Convert-CardDefinition $_ })
        $signatures = @($definitions | ForEach-Object { @($_.officialName,$_.cardType,$_.class,$_.trait,$_.text,$_.cost,$_.attack,$_.defense,($_.faces | ConvertTo-Json -Depth 8 -Compress)) | ConvertTo-Json -Compress } | Select-Object -Unique)
        if ($definitions.Count -and $signatures.Count -eq 1) {
            $chosen = $definitions | Sort-Object { $_.id } | Select-Object -First 1
            $found[$chosen.id] = $chosen
        } else {
            $missing += @{name=$item.name; reason=$(if($definitions.Count){'ambiguous'}else{'not-found'})}
        }
    }
    return @{schemaVersion=1; id='automatic-card-details'; name='Automatically retrieved card details'; language='en'; version=[datetime]::UtcNow.ToString('yyyy-MM-dd'); source=$script:CardSource; cards=@($found.Values); missing=$missing}
}
. (Join-Path $PSScriptRoot 'lan-server.ps1')
if ($FunctionsOnly) { return }
if($LAN){Initialize-LanRecovery $RecoveryDirectory}

$assets = @{'index.html'='text/html';'logo.svg'='image/svg+xml';'style.css'='text/css';'playmat.css'='text/css';'tokens.css'='text/css';'arena.css'='text/css';'obsidian.css'='text/css';'table-layout.css'='text/css';'app.js'='text/javascript';'library.js'='text/javascript';'lookup.js'='text/javascript';'lan-client.js'='text/javascript';'card-catalog.js'='text/javascript';'token-catalog.js'='text/javascript';'standard-library.js'='text/javascript';'art-links.js'='text/javascript'}
$listener = [Net.Sockets.TcpListener]::new($(if($LAN){[Net.IPAddress]::Any}else{[Net.IPAddress]::Loopback}),$Port)
try { $listener.Start() } catch { $listener = [Net.Sockets.TcpListener]::new($(if($LAN){[Net.IPAddress]::Any}else{[Net.IPAddress]::Loopback}),0); $listener.Start() }
$actualPort = $listener.LocalEndpoint.Port
$origin = 'http://127.0.0.1:' + $actualPort
$lanAddresses=@([Net.Dns]::GetHostAddresses([Net.Dns]::GetHostName()) | Where-Object {$_.AddressFamily -eq [Net.Sockets.AddressFamily]::InterNetwork} | ForEach-Object {$_.IPAddressToString})
$allowedHosts=@('127.0.0.1:'+ $actualPort)+@($lanAddresses | ForEach-Object {$_+':'+$actualPort})
$joinUrls=@($lanAddresses | ForEach-Object {'http://'+$_+':'+$actualPort})
Write-Host ('Beyond Evolved: ' + $origin)
if($LAN){Write-Host 'LAN hosting enabled. Allow Private network access if Windows Firewall asks.';foreach($joinUrl in $joinUrls){Write-Host ('Guest address: '+$joinUrl)}}
Write-Host 'Keep this window open while playing. Ctrl+C stops the local launcher.'
if (-not $NoBrowser) { $launchUrl=if($LAN){$origin+'/?lan=host'}else{$origin}; Start-Process $launchUrl }
try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $client.ReceiveTimeout = 10000; $client.SendTimeout = 10000
            $stream = $client.GetStream()
            $headerBytes = [Collections.Generic.List[byte]]::new()
            while ($headerBytes.Count -lt 16384) {
                $next = $stream.ReadByte()
                if ($next -lt 0) { throw 'Incomplete request.' }
                $headerBytes.Add([byte]$next)
                $n = $headerBytes.Count
                if ($n -ge 4 -and $headerBytes[$n-4] -eq 13 -and $headerBytes[$n-3] -eq 10 -and $headerBytes[$n-2] -eq 13 -and $headerBytes[$n-1] -eq 10) { break }
            }
            $lines = [Text.Encoding]::ASCII.GetString($headerBytes.ToArray()) -split "`r`n"
            $request = $lines[0] -split ' '
            $headers = @{}
            foreach ($line in $lines[1..($lines.Length-1)]) { if ($line -match '^([^:]+):\s*(.*)$') { $headers[$matches[1]] = $matches[2].Trim() } }
            $status = 200; $type = 'application/json'
            $body = $null
            $localClient=[Net.IPAddress]::IsLoopback($client.Client.RemoteEndPoint.Address)
            $path=($request[1] -split '\?',2)[0]
            $validOrigin=(-not $headers.Origin -or $headers.Origin -ceq ('http://'+$headers.Host))
            $isLanApi=$path.StartsWith('/api/lan/')
            if ($headers.Host -notin $allowedHosts) { $status=403; $body=@{error='Host address not accepted.'} }
            elseif ($request[0] -eq 'GET' -and $isLanApi) {
                if(-not $validOrigin){$status=403;$body=@{error='Origin not accepted.'}}
                else{$route=Invoke-LanRequest 'GET' $path $null $headers['X-LAN-Token'] $localClient ([bool]$LAN) $joinUrls;$status=$route.status;$body=$route.body}
            }
            elseif ($request[0] -eq 'GET') {
                $name=$path.TrimStart('/');if(-not $name){$name='index.html'}
                if ($assets.ContainsKey($name)) { $body=[IO.File]::ReadAllBytes((Join-Path $PSScriptRoot $name)); $type=$assets[$name] }
                else { $status=404; $body=@{error='Not found.'} }
            } elseif ($request[0] -eq 'POST' -and ($isLanApi -or $path -eq '/api/card-details')) {
                if(-not $validOrigin -or $headers['Content-Type'] -notmatch '^application/json(?:;|$)'){$status=403;$body=@{error='Origin or content type not accepted.'}}
                else {
                    try {
                        $size=[int]$headers['Content-Length'];$maxSize=if($isLanApi){8000000}else{150000}
                        if($size -le 0 -or $size -gt $maxSize){throw 'Invalid request size.'}
                        $raw=[byte[]]::new($size);$received=0
                        while($received -lt $size){$count=$stream.Read($raw,$received,$size-$received);if($count -le 0){throw 'Incomplete request.'};$received+=$count}
                        $data=[Text.Encoding]::UTF8.GetString($raw) | ConvertFrom-Json
                        if($isLanApi){$route=Invoke-LanRequest 'POST' $path $data $headers['X-LAN-Token'] $localClient ([bool]$LAN) $joinUrls;$status=$route.status;$body=$route.body}
                        elseif(-not $localClient -and (Get-LanSeat $headers['X-LAN-Token']) -lt 0){$status=401;$body=@{error='Join the LAN room before requesting card details.'}}
                        else{$body=Find-CardDetails $data.cards $null}
                    }catch{$status=502;$body=@{error='Request could not be completed. Your previous game state is unchanged; retry later.'}}
                }
            }else{$status=404;$body=@{error='Not found.'}}
            $payload = if ($body -is [byte[]]) { $body } else { [Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 16 -Compress)) }
            $responseHeader = [Text.Encoding]::ASCII.GetBytes("HTTP/1.1 $status Response`r`nContent-Type: $type; charset=utf-8`r`nContent-Length: $($payload.Length)`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`nConnection: close`r`n`r`n")
            $stream.Write($responseHeader,0,$responseHeader.Length)
            $stream.Write($payload,0,$payload.Length)
        } catch { Write-Verbose $_.Exception.Message }
        finally { $client.Dispose() }
    }
} finally { $listener.Stop();if($script:LanRecoveryLock){$script:LanRecoveryLock.Dispose()} }
