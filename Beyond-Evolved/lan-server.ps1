# Authoritative in-memory LAN room. Never return the complete game to a browser.
$script:LanZones = @('deck','hand','field','graveyard','evoGraveyard','banished','evolve','ex')
$script:LanRoom = $null
function New-LanSecret {
    $bytes = [byte[]]::new(32); $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return ([BitConverter]::ToString($bytes)).Replace('-','').ToLowerInvariant()
}
function Copy-LanData($Data) { return ($Data | ConvertTo-Json -Depth 30 -Compress | ConvertFrom-Json) }
function New-LanPlayer($Seat) {
    $p=@{name=('Player '+($Seat+1));life=20;pp=0;max=0;ep=0;sep=0;turnsStarted=0;hidden=$false}
    foreach($zone in $script:LanZones){$p[$zone]=@()}
    return $p
}
function Start-LanTurn($Game,$Seat) {
    $p=$Game.players[$Seat];$first=$p.turnsStarted -eq 0
    $p.turnsStarted=[math]::Min(1000000,[int]$p.turnsStarted+1)
    $p.max=if($first){1}else{[math]::Min(10,[math]::Max(0,[int]$p.max)+1)}
    $p.pp=$p.max
    foreach($c in $p.field){$c.rested=$false}
}
function New-LanGame { $game=@{version=1;active=0;turn=1;players=@((New-LanPlayer 0),(New-LanPlayer 1));log=@('LAN table created. Each player can load their own deck.')};Start-LanTurn $game 0;return $game }
function Get-LanSeat($Token) {
    if(-not $script:LanRoom -or -not $Token){return -1}
    if($Token -ceq $script:LanRoom.hostToken){return 0}
    if($script:LanRoom.guestToken -and $Token -ceq $script:LanRoom.guestToken){return 1}
    return -1
}
function New-LanHiddenCard($Id,$Source=$null) {
    $c=@{id=$Id;name='Hidden card';image='';rested=$false;faceDown=$true;damage=0;attack=0;defense=0;masked=$true;home='deck'}
    if($Source){$c.rested=[bool]$Source.rested;if($Source.stackOn){$c.stackOn=$Source.stackOn};if($Source.attachment){$c.attachment=$Source.attachment}}
    return $c
}
function Get-LanView($Seat) {
    $view=Copy-LanData $script:LanRoom.game
    $opponent=1-$Seat
    foreach($zone in @('hand','deck')){
        $hiddenCards=@();$n=0
        foreach($unused in $view.players[$opponent].$zone){$hiddenCards+=New-LanHiddenCard ('hidden-'+$zone+'-'+$n);$n++}
        $view.players[$opponent].$zone=$hiddenCards
    }
    foreach($zone in $script:LanZones){
        if($zone -in @('hand','deck')){continue}
        $view.players[$opponent].$zone=@($view.players[$opponent].$zone | ForEach-Object {if($_.faceDown){New-LanHiddenCard $_.id $_}else{$_}})
    }
    $canUndo=$script:LanRoom.history.Count -gt 0 -and $script:LanRoom.history[$script:LanRoom.history.Count-1].seat -eq $Seat
    return @{seat=$Seat;revision=$script:LanRoom.revision;game=$view;guestJoined=[bool]$script:LanRoom.guestToken;canUndo=$canUndo;roomId=$script:LanRoom.roomId;phase=$script:LanRoom.phase;ready=@($script:LanRoom.ready);startingPlayer=$script:LanRoom.startingPlayer;present=@((Get-LanPresence 0),(Get-LanPresence 1));recoveryKey=$(if($Seat -eq 1){$script:LanRoom.guestRecoveryKey}else{''})}
}
function Test-LanPlayer($Player,$Opponent) {
    if($null -eq $Player -or $Player.name -isnot [string] -or $Player.name.Length -gt 100 -or $Player.hidden -isnot [bool]){throw 'Invalid player.'}
    foreach($key in @('life','pp','max','ep','sep')){if($Player.$key -isnot [ValueType] -or $Player.$key -is [bool] -or [double]$Player.$key -ne [math]::Truncate([double]$Player.$key) -or [math]::Abs([double]$Player.$key) -gt 999){throw 'Invalid counters.'}}
    $ids=@{};foreach($zone in $script:LanZones){foreach($c in $Opponent.$zone){$ids[$c.id]=$true}}
    foreach($zone in $script:LanZones){
        if($Player.$zone -isnot [array] -or $Player.$zone.Count -gt 500){throw 'Invalid zone.'}
        foreach($c in $Player.$zone){
            foreach($optional in @('text','refId','tokenRef','isToken','stackOn','attachment','lanInfo','lanArt')){if($c.PSObject.Properties[$optional] -and $null -eq $c.$optional){$c.PSObject.Properties.Remove($optional)}}
            if($c.id -isnot [string] -or -not $c.id -or $c.id.Length -gt 100 -or $ids.ContainsKey($c.id) -or $c.name -isnot [string] -or $c.name.Length -gt 320 -or $c.masked){throw 'Invalid card.'}
            $ids[$c.id]=$true
            if($c.rested -isnot [bool] -or $c.faceDown -isnot [bool] -or $c.home -notin @('deck','evolve','token')){throw 'Invalid card state.'}
            foreach($key in @('damage','attack','defense')){if($c.$key -isnot [ValueType] -or $c.$key -is [bool] -or [double]$c.$key -ne [math]::Truncate([double]$c.$key) -or [math]::Abs([double]$c.$key) -gt 999){throw 'Invalid card stats.'}}
            if($null -ne $c.isToken -and $c.isToken -isnot [bool]){throw 'Invalid token state.'}
            if($c.image -isnot [string]){throw 'Invalid image state.'};$c.image=''
            foreach($key in @('text','tokenRef','refId')){if($null -ne $c.$key -and ($c.$key -isnot [string] -or $c.$key.Length -gt 20000)){throw 'Invalid card text.'}}
            if($null -ne $c.stackOn -and ($zone -ne 'field' -or $c.stackOn -isnot [string] -or -not $c.stackOn)){throw 'Invalid stack.'}
            if($null -ne $c.attachment -and ($zone -ne 'field' -or $c.attachment -ne 'equipment' -or -not $c.stackOn)){throw 'Invalid attachment.'}
            if($c.lanInfo){
                $cleanInfo=@{}
                foreach($key in @('name','cardType','text','class','trait','number','source','cost','attack','defense')){
                    if($null -ne $c.lanInfo.$key -and ($c.lanInfo.$key -isnot [string] -or $c.lanInfo.$key.Length -gt 50000)){throw 'Invalid card definition.'}
                    if($null -ne $c.lanInfo.$key){$cleanInfo[$key]=$c.lanInfo.$key}
                }
                if($c.lanInfo.source -and $c.lanInfo.source -notmatch '^https?://'){throw 'Invalid source URL.'}
                if($null -ne $c.lanInfo.faces){
                    if($c.lanInfo.faces -isnot [array] -or $c.lanInfo.faces.Count -gt 8){throw 'Invalid alternate faces.'}
                    $cleanFaces=@()
                    foreach($face in $c.lanInfo.faces){$cleanFace=@{};foreach($key in @('name','text','cardType','trait','cost','attack','defense')){if($null -ne $face.$key -and ($face.$key -isnot [string] -or $face.$key.Length -gt 50000)){throw 'Invalid face text.'};$cleanFace[$key]=[string]$face.$key};$cleanFaces+=$cleanFace}
                    $cleanInfo.faces=$cleanFaces
                }
                $c.lanInfo=[pscustomobject]$cleanInfo
            }
            if($c.lanArt -and ($c.lanArt -isnot [string] -or $c.lanArt.Length -gt 2000 -or $c.lanArt -notmatch '^https?://')){throw 'Invalid artwork link.'}
        }
    }
    foreach($c in $Player.field){if($c.stackOn){$roots=@($Player.field | Where-Object {$_.id -ceq $c.stackOn -and -not $_.stackOn});if($roots.Count -ne 1 -or $c.id -ceq $c.stackOn){throw 'Invalid stack reference.'}}}
}
function Shuffle-LanCards($Cards) {
    $result=@($Cards);$rng=[Security.Cryptography.RandomNumberGenerator]::Create();$bytes=[byte[]]::new(4)
    try{for($i=$result.Count-1;$i -gt 0;$i--){$range=[uint64]($i+1);$limit=[uint64]4294967296-([uint64]4294967296%$range);do{$rng.GetBytes($bytes);$value=[uint64][BitConverter]::ToUInt32($bytes,0)}while($value -ge $limit);$j=[int]($value%$range);$temp=$result[$i];$result[$i]=$result[$j];$result[$j]=$temp}}
    finally{$rng.Dispose()}
    return ,$result
}
function Reset-LanPlayer($p) {
        $returned=@{deck=@();evolve=@()}
        foreach($zone in $script:LanZones){foreach($c in $p.$zone){
            if($c.home -eq 'token' -or $c.isToken -or $c.tokenRef){continue}
            $cardHome=if($c.home -eq 'evolve'){'evolve'}else{'deck'}
            $c.rested=$false;$c.faceDown=$false;$c.damage=0;$c.attack=0;$c.defense=0
            $c.PSObject.Properties.Remove('stackOn');$c.PSObject.Properties.Remove('attachment')
            $returned[$cardHome]+=$c
        }}
        foreach($zone in $script:LanZones){$p.$zone=@(if($returned.ContainsKey($zone)){$returned[$zone]})}
        $p.deck=Shuffle-LanCards $p.deck
        $p.life=20;$p.pp=0;$p.max=0;$p.ep=0;$p.sep=0;$p.turnsStarted=0
}
function Reset-LanMatch {
    foreach($p in $script:LanRoom.game.players){Reset-LanPlayer $p}
    $script:LanRoom.game.active=0;$script:LanRoom.game.turn=1
    Start-LanTurn $script:LanRoom.game 0
}
function Invoke-LanCore($Method,$Path,$Data,$Token,$Local,$Enabled,$JoinUrls) {
    if(-not $Enabled){return @{status=400;body=@{error='Start Host LAN Game.cmd to enable LAN play.'}}}
    if($Path -eq '/api/lan/info'){return @{status=200;body=@{enabled=$true;roomExists=($null -ne $script:LanRoom);canHost=[bool]$Local}}}
    if($Path -eq '/api/lan/host' -and $Method -eq 'POST'){
        if(-not $Local){return @{status=403;body=@{error='Only the launcher computer can host.'}}}
        if($script:LanRoom){return @{status=409;body=@{error='A room already exists. Reconnect from the original host tab, or restart the launcher for another room.'}}}
        $script:LanRoom=@{hostToken=(New-LanSecret);guestToken='';joinCode=(New-LanSecret).Substring(0,16);revision=1;game=(Copy-LanData (New-LanGame));history=[Collections.Generic.List[object]]::new()}
        return @{status=200;body=@{token=$script:LanRoom.hostToken;joinCode=$script:LanRoom.joinCode;joinUrls=$JoinUrls;view=(Get-LanView 0)}}
    }
    if($Path -eq '/api/lan/join' -and $Method -eq 'POST'){
        if(-not $script:LanRoom -or $Data.code -isnot [string] -or $Data.code.Trim() -cne $script:LanRoom.joinCode){return @{status=403;body=@{error='Room code was not accepted.'}}}
        if($script:LanRoom.guestToken){return @{status=409;body=@{error='The second seat is already taken. Reconnect using the same browser tab.'}}}
        $script:LanRoom.guestToken=New-LanSecret
        return @{status=200;body=@{token=$script:LanRoom.guestToken;view=(Get-LanView 1)}}
    }
    $seat=Get-LanSeat $Token
    if($seat -lt 0){return @{status=401;body=@{error='Join the room before requesting game data.'}}}
    if($Path -eq '/api/lan/state' -and $Method -eq 'GET'){return @{status=200;body=(Get-LanView $seat)}}
    if($Path -ne '/api/lan/action' -or $Method -ne 'POST'){return @{status=404;body=@{error='Not found.'}}}
    if($Data.revision -ne $script:LanRoom.revision){return @{status=409;body=@{error='The table changed. The latest state has been loaded; try your action again.';view=(Get-LanView $seat)}}}
    $action=[string]$Data.action
    if($action -in @('rematch','new-game') -and $seat -ne 0){return @{status=403;body=@{error='Only the host can restart the match.'}}}
    if($action -eq 'pass' -and $script:LanRoom.game.active -ne $seat){return @{status=403;body=@{error='Only the current player can end their turn.'}}}
    if($action -eq 'undo'){
        if(-not $script:LanRoom.history.Count -or $script:LanRoom.history[$script:LanRoom.history.Count-1].seat -ne $seat){return @{status=403;body=@{error='Only the player who made the last action can undo it.'}}}
        $last=$script:LanRoom.history[$script:LanRoom.history.Count-1];$script:LanRoom.history.RemoveAt($script:LanRoom.history.Count-1);$script:LanRoom.game=Copy-LanData $last.game;if($last.phase){$script:LanRoom.phase=$last.phase;$script:LanRoom.ready=@($last.ready);$script:LanRoom.startingPlayer=$last.startingPlayer}
    }else{
        if($action -notin @('update','pass','rematch','new-game','reset-player')){return @{status=400;body=@{error='Unsupported action.'}}}
        if($action -eq 'update'){
            try{$incoming=Copy-LanData $Data.player;$incoming | Add-Member -NotePropertyName turnsStarted -NotePropertyValue $script:LanRoom.game.players[$seat].turnsStarted -Force;Test-LanPlayer $incoming $script:LanRoom.game.players[1-$seat];$Data.player=$incoming}catch{return @{status=400;body=@{error='The player update was invalid.'}}}
        }
        $script:LanRoom.history.Add(@{seat=$seat;game=(Copy-LanData $script:LanRoom.game);phase=$script:LanRoom.phase;ready=@($script:LanRoom.ready);startingPlayer=$script:LanRoom.startingPlayer})
        if($script:LanRoom.history.Count -gt 60){$script:LanRoom.history.RemoveAt(0)}
        switch($action){
            'update'{$script:LanRoom.game.players[$seat]=Copy-LanData $Data.player}
            'pass'{$script:LanRoom.game.active=1-$seat;$script:LanRoom.game.turn++;Start-LanTurn $script:LanRoom.game (1-$seat)}
            'rematch'{Reset-LanMatch}
            'new-game'{$script:LanRoom.game=Copy-LanData (New-LanGame)}
            'reset-player'{Reset-LanPlayer $script:LanRoom.game.players[$seat];if($script:LanRoom.game.active -eq $seat){Start-LanTurn $script:LanRoom.game $seat}}
        }
    }
    # Client messages can contain private card names. Publish only generic server messages.
    $message=if($action -eq 'pass'){'Player '+($seat+1)+' ended their turn.'}elseif($action -eq 'rematch'){'The host started a rematch.'}elseif($action -eq 'new-game'){'The host started a blank new game.'}elseif($action -eq 'undo'){'Player '+($seat+1)+' undid their last action.'}else{'Player '+($seat+1)+' updated their cards or resources.'}
    $script:LanRoom.game.log=@($message)+@($script:LanRoom.game.log | Select-Object -First 99)
    $script:LanRoom.revision++
    return @{status=200;body=(Get-LanView $seat)}
}

. (Join-Path $PSScriptRoot 'lan-lifecycle.ps1')
