# Recovery is private host data outside the application directory and downloads.
$script:LanRecoveryFile=$null
$script:LanRecoveryLock=$null
function Copy-LanRoom($Room) {
    if(-not $Room){return $null}
    $copy=@{};foreach($key in $Room.Keys){if($key -eq 'game'){$copy.game=Copy-LanData $Room.game}elseif($key -eq 'history'){$copy.history=[Collections.Generic.List[object]]::new();foreach($entry in $Room.history){$copy.history.Add($entry)}}elseif($key -in @('ready','lastSeen')){$copy[$key]=@($Room[$key])}else{$copy[$key]=$Room[$key]}}
    return $copy
}
function Set-LanLobby {
    $script:LanRoom.phase='lobby';$script:LanRoom.ready=@($false,$false)
    $script:LanRoom.game.active=$script:LanRoom.startingPlayer;$script:LanRoom.game.turn=1
    foreach($p in $script:LanRoom.game.players){$p.pp=0;$p.max=0;$p.turnsStarted=0}
}
function Save-LanRecovery {
    if(-not $script:LanRecoveryFile -or -not $script:LanRoom){return}
    $game=Copy-LanData $script:LanRoom.game
    foreach($p in $game.players){foreach($zone in $script:LanZones){foreach($c in $p.$zone){$c.image='';$c.PSObject.Properties.Remove('lanArt')}}}
    $record=@{schemaVersion=1;roomId=$script:LanRoom.roomId;hostToken=$script:LanRoom.hostToken;guestToken=$script:LanRoom.guestToken;guestRecoveryKey=$script:LanRoom.guestRecoveryKey;joinCode=$script:LanRoom.joinCode;revision=$script:LanRoom.revision;game=$game;phase=$script:LanRoom.phase;ready=@($script:LanRoom.ready);startingPlayer=$script:LanRoom.startingPlayer;savedUtc=[datetime]::UtcNow.ToString('o')}
    Add-Type -AssemblyName System.Security
    $plain=[Text.Encoding]::UTF8.GetBytes(($record | ConvertTo-Json -Depth 30 -Compress))
    $protected=[Security.Cryptography.ProtectedData]::Protect($plain,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
    $temp=$script:LanRecoveryFile+'.tmp';[IO.File]::WriteAllBytes($temp,$protected)
    if([IO.File]::Exists($script:LanRecoveryFile)){[IO.File]::Replace($temp,$script:LanRecoveryFile,$script:LanRecoveryFile+'.bak',$true)}else{[IO.File]::Move($temp,$script:LanRecoveryFile)}
    $script:LanRoom.savedUtc=$record.savedUtc
}
function Read-LanRecovery($Path) {
    Add-Type -AssemblyName System.Security
    $plain=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($Path),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
    $r=[Text.Encoding]::UTF8.GetString($plain) | ConvertFrom-Json
    if($r.schemaVersion -ne 1 -or $r.roomId -notmatch '^[a-f0-9]{64}$' -or $r.hostToken -notmatch '^[a-f0-9]{64}$' -or $r.joinCode -notmatch '^[a-f0-9]{16}$' -or $r.guestRecoveryKey -notmatch '^[a-f0-9]{64}$' -or ($r.guestToken -and $r.guestToken -notmatch '^[a-f0-9]{64}$')){throw 'Unsupported recovery identity.'}
    if($r.phase -notin @('lobby','playing') -or $r.startingPlayer -notin @(0,1) -or $r.ready -isnot [array] -or $r.ready.Count -ne 2 -or @($r.ready | Where-Object {$_ -isnot [bool]}).Count -gt 0){throw 'Invalid saved setup.'}
    $g=$r.game
    if($g.version -ne 1 -or $g.players -isnot [array] -or $g.players.Count -ne 2 -or $g.active -notin @(0,1) -or $g.turn -lt 1 -or $g.log -isnot [array]){throw 'Invalid saved match.'}
    Test-LanPlayer $g.players[0] $g.players[1];Test-LanPlayer $g.players[1] $g.players[0]
    foreach($p in $g.players){if($p.turnsStarted -isnot [ValueType] -or $p.turnsStarted -lt 0 -or $p.turnsStarted -gt 1000000){throw 'Invalid saved turns.'}}
    return @{roomId=$r.roomId;hostToken=$r.hostToken;guestToken=[string]$r.guestToken;guestRecoveryKey=$r.guestRecoveryKey;joinCode=$r.joinCode;revision=([int]$r.revision+1);game=$g;phase=$r.phase;ready=@($r.ready);startingPlayer=[int]$r.startingPlayer;history=[Collections.Generic.List[object]]::new();lastSeen=@([datetime]::MinValue,[datetime]::MinValue);savedUtc=$r.savedUtc;recovered=$true}
}
function Initialize-LanRecovery($Directory) {
    if(-not $Directory){$Directory=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'BeyondEvolved'}
    $directoryPath=[IO.Path]::GetFullPath($Directory);[void][IO.Directory]::CreateDirectory($directoryPath)
    $script:LanRecoveryFile=Join-Path $directoryPath 'lan-recovery.dat'
    try{$script:LanRecoveryLock=[IO.File]::Open((Join-Path $directoryPath 'lan-recovery.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)}catch{throw 'Another LAN launcher is using this recovery folder. Use the existing host window.'}
    $primary=[IO.File]::Exists($script:LanRecoveryFile);$backup=[IO.File]::Exists($script:LanRecoveryFile+'.bak')
    if($primary -or $backup){
        $restored=$false
        foreach($path in @($script:LanRecoveryFile,($script:LanRecoveryFile+'.bak'))){if([IO.File]::Exists($path)){try{$script:LanRoom=Read-LanRecovery $path;$restored=$true;break}catch{}}}
        if(-not $restored){$script:LanRecoveryLock.Dispose();$script:LanRecoveryLock=$null;throw 'The saved LAN match could not be read. Recovery files were preserved; do not overwrite them if you need this match.'}
        Write-Host 'Recovered the saved LAN match. Resume the host seat in the browser.'
    }
}
function Get-LanPresence($Seat){if(-not $script:LanRoom -or -not $script:LanRoom.lastSeen){return $false};return ([datetime]::UtcNow-$script:LanRoom.lastSeen[$Seat]).TotalSeconds -lt 15}
function Get-LanSessionResult($Seat,$JoinUrls) {
    $result=@{token=$(if($Seat -eq 0){$script:LanRoom.hostToken}else{$script:LanRoom.guestToken});roomId=$script:LanRoom.roomId;joinCode=$script:LanRoom.joinCode;joinUrls=$JoinUrls;view=(Get-LanView $Seat)}
    if($Seat -eq 1){$result.recoveryKey=$script:LanRoom.guestRecoveryKey}
    return $result
}
function Invoke-LanRequest($Method,$Path,$Data,$Token,$Local,$Enabled,$JoinUrls) {
    if(-not $Enabled){return Invoke-LanCore $Method $Path $Data $Token $Local $Enabled $JoinUrls}
    if($Path -eq '/api/lan/info'){return @{status=200;body=@{enabled=$true;roomExists=($null -ne $script:LanRoom);canHost=[bool]$Local;recovered=($script:LanRoom -and $script:LanRoom.recovered)}}}
    $before=if($Method -eq 'POST'){Copy-LanRoom $script:LanRoom}else{$script:LanRoom}
    try{
        if($Path -eq '/api/lan/recover-host' -and $Method -eq 'POST'){
            if(-not $Local -or -not $script:LanRoom){return @{status=403;body=@{error='Resume the host from the launcher computer.'}}}
            $script:LanRoom.lastSeen[0]=[datetime]::UtcNow
            return @{status=200;body=(Get-LanSessionResult 0 $JoinUrls)}
        }
        if($Path -eq '/api/lan/rejoin' -and $Method -eq 'POST'){
            if(-not $script:LanRoom -or $Data.code -isnot [string] -or $Data.recoveryKey -isnot [string] -or $Data.code.Trim() -cne $script:LanRoom.joinCode -or $Data.recoveryKey.Trim() -cne $script:LanRoom.guestRecoveryKey -or -not $script:LanRoom.guestToken){return @{status=403;body=@{error='The room code or personal recovery key was not accepted.'}}}
            $script:LanRoom.guestToken=New-LanSecret;$script:LanRoom.lastSeen[1]=[datetime]::UtcNow
            if($script:LanRoom.phase -eq 'lobby'){$script:LanRoom.ready[1]=$false}
            $script:LanRoom.revision++;Save-LanRecovery
            return @{status=200;body=(Get-LanSessionResult 1 $JoinUrls)}
        }
        $seat=Get-LanSeat $Token
        if($seat -ge 0){$script:LanRoom.lastSeen[$seat]=[datetime]::UtcNow}
        if($Path -eq '/api/lan/action' -and $Method -eq 'POST' -and $seat -ge 0){
            if($Data.revision -ne $script:LanRoom.revision){return @{status=409;body=@{error='The table changed. Check the updated setup or table and try again.';view=(Get-LanView $seat)}}}
            $action=[string]$Data.action
            if($action -in @('ready','set-first','start')){
                if($script:LanRoom.phase -ne 'lobby'){return @{status=409;body=@{error='The match has already started.';view=(Get-LanView $seat)}}}
                switch($action){
                    'ready'{if($Data.ready -isnot [bool]){return @{status=400;body=@{error='Choose Ready or Not ready.'}}};if($Data.ready -and $script:LanRoom.game.players[$seat].deck.Count -eq 0){return @{status=400;body=@{error='Load your main deck before marking Ready.'}}};$script:LanRoom.ready[$seat]=$Data.ready}
                    'set-first'{if($seat -ne 0 -or $Data.first -notin @(0,1)){return @{status=403;body=@{error='Only the host chooses who goes first.'}}};$script:LanRoom.startingPlayer=[int]$Data.first;$script:LanRoom.game.active=[int]$Data.first}
                    'start'{
                        if($seat -ne 0 -or -not $script:LanRoom.guestToken -or -not $script:LanRoom.ready[0] -or -not $script:LanRoom.ready[1] -or -not (Get-LanPresence 1)){return @{status=403;body=@{error='Both connected players must load decks and mark Ready before the host starts.'}}}
                        foreach($p in $script:LanRoom.game.players){$p.deck=Shuffle-LanCards $p.deck;$p.pp=0;$p.max=0;$p.turnsStarted=0}
                        $script:LanRoom.game.active=$script:LanRoom.startingPlayer;$script:LanRoom.game.turn=1
                        Start-LanTurn $script:LanRoom.game $script:LanRoom.startingPlayer
                        $script:LanRoom.phase='playing';$script:LanRoom.history.Clear()
                        $script:LanRoom.game.log=@(('Match started. Player '+($script:LanRoom.startingPlayer+1)+' goes first.'))
                    }
                }
                $script:LanRoom.revision++;Save-LanRecovery
                return @{status=200;body=(Get-LanView $seat)}
            }
            if($script:LanRoom.phase -eq 'lobby' -and $action -eq 'pass'){return @{status=403;body=@{error='Finish match setup before ending a turn.'}}}
            if($script:LanRoom.phase -eq 'lobby' -and $action -eq 'update'){
                foreach($zone in $script:LanZones){if($zone -notin @('deck','evolve') -and @($Data.player.$zone).Count -gt 0){return @{status=400;body=@{error='Load decks during setup; play cards after the match starts.'}}}}
                $Data.player.pp=0;$Data.player.max=0;$Data.player.turnsStarted=0
            }
        }
        $result=Invoke-LanCore $Method $Path $Data $Token $Local $Enabled $JoinUrls
        if($result.status -eq 200 -and $Method -eq 'POST'){
            switch($Path){
                '/api/lan/host'{
                    $script:LanRoom.roomId=New-LanSecret;$script:LanRoom.guestRecoveryKey=New-LanSecret;$script:LanRoom.startingPlayer=0;$script:LanRoom.lastSeen=@([datetime]::UtcNow,[datetime]::MinValue);$script:LanRoom.recovered=$false
                    Set-LanLobby;Save-LanRecovery;$result.body=Get-LanSessionResult 0 $JoinUrls
                }
                '/api/lan/join'{$script:LanRoom.lastSeen[1]=[datetime]::UtcNow;Save-LanRecovery;$result.body=Get-LanSessionResult 1 $JoinUrls}
                '/api/lan/action'{
                    if($Data.action -in @('rematch','new-game')){Set-LanLobby}
                    if($Data.action -eq 'reset-player' -and $script:LanRoom.phase -eq 'lobby'){$p=$script:LanRoom.game.players[$seat];$p.pp=0;$p.max=0;$p.turnsStarted=0}
                    if($script:LanRoom.phase -eq 'lobby' -and $Data.action -in @('update','reset-player')){$script:LanRoom.ready[$seat]=$false}
                    Save-LanRecovery;$result.body=Get-LanView $seat
                }
            }
        }
        if($result.status -eq 200 -and $Path -eq '/api/lan/state' -and $seat -eq 0){$result.body.joinUrls=$JoinUrls}
        return $result
    }catch{
        $script:LanRoom=$before
        return @{status=503;body=@{error='The host could not save this change. The previous match state was kept; check disk access and retry.'}}
    }
}
