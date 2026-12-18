# Registers /pb in your Discord server. Run it once after creating the bot, and again if the lists below change.
# It asks for the bot token; nothing is saved.
#
#   powershell -ExecutionPolicy Bypass -File .\register-commands.ps1 -ApplicationId 123... -ServerId 456...

param(
  [Parameter(Mandatory = $true)][string]$ApplicationId,
  [Parameter(Mandatory = $true)][string]$ServerId
)

$secure = Read-Host -Prompt 'Bot token (from the Bot page of the Discord Developer Portal)' -AsSecureString
$token = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

# The values match BOARDS in worker.js. Discord allows up to 25 choices in each list.
$raids = @(
  @{ name = 'Chambers of Xeric'; value = 'cox' },
  @{ name = 'Chambers of Xeric: Challenge Mode'; value = 'cox-cm' },
  @{ name = 'Theatre of Blood'; value = 'tob' },
  @{ name = 'Theatre of Blood: Hard Mode'; value = 'tob-hm' },
  @{ name = 'Tombs of Amascut'; value = 'toa' },
  @{ name = 'Tombs of Amascut: Expert Mode'; value = 'toa-expert' },
  @{ name = 'The Fractured Archive'; value = 'tfa' }
)
$bosses = @(
  @{ name = 'Alchemical Hydra'; value = 'hydra' },
  @{ name = 'Amoxliatl'; value = 'amoxliatl' },
  @{ name = 'Araxxor'; value = 'araxxor' },
  @{ name = 'Duke Sucellus'; value = 'duke' },
  @{ name = 'Duke Sucellus: Awakened'; value = 'duke-awakened' },
  @{ name = 'Doom of Mokhaiotl: Delves 1-8'; value = 'doom' },
  @{ name = 'Doom of Mokhaiotl: Deepest delve'; value = 'doom-delve' },
  @{ name = 'The Leviathan'; value = 'leviathan' },
  @{ name = 'The Leviathan: Awakened'; value = 'leviathan-awakened' },
  @{ name = 'Grotesque Guardians'; value = 'guardians' },
  @{ name = 'The Gauntlet'; value = 'gauntlet' },
  @{ name = 'Corrupted Gauntlet'; value = 'corrupted-gauntlet' },
  @{ name = 'Hespori'; value = 'hespori' },
  @{ name = 'Mimic'; value = 'mimic' },
  @{ name = 'Phantom Muspah'; value = 'muspah' },
  @{ name = 'Maggot King'; value = 'maggot-king' },
  @{ name = 'Vardorvis'; value = 'vardorvis' },
  @{ name = 'Vardorvis: Awakened'; value = 'vardorvis-awakened' },
  @{ name = 'Vorkath'; value = 'vorkath' },
  @{ name = 'The Whisperer'; value = 'whisperer' },
  @{ name = 'The Whisperer: Awakened'; value = 'whisperer-awakened' },
  @{ name = 'Zulrah'; value = 'zulrah' }
)
$waves = @(
  @{ name = 'Fortis Colosseum'; value = 'colosseum' },
  @{ name = 'The Inferno'; value = 'inferno' },
  @{ name = 'TzHaar Fight Cave'; value = 'fight-cave' }
)
$sizes = @(
  @{ name = 'Solo'; value = 1 }, @{ name = 'Duo'; value = 2 }, @{ name = 'Trio'; value = 3 },
  @{ name = '5 players'; value = 5 }, @{ name = '8 players'; value = 8 }
)

$time = @{ type = 3; name = 'time'; description = 'Your time as it shows in game, like 14:28.8'; required = $true; max_length = 12 }
$bossTime = @{ type = 3; name = 'time'; description = 'Your time, like 1:08.4. For deepest delve, the level you reached'; required = $true; max_length = 12 }
$raidShot = @{ type = 11; name = 'screenshot'; description = 'Screenshot that shows the time, the team size and your RSN'; required = $true }
$shot = @{ type = 11; name = 'screenshot'; description = 'Screenshot that shows the time (or delve level) and your RSN'; required = $true }
$rsn = @{ type = 3; name = 'rsn'; description = 'Your RSN. Needed the first time; after that the bot remembers it'; required = $false; max_length = 12 }
$note = @{ type = 3; name = 'note'; description = 'Anything the mod should know (optional)'; required = $false; max_length = 200 }
$commands = @(
  @{
    name        = 'pb'
    description = 'Submit a PB for the SoulBane PB site, with a screenshot'
    contexts    = @(0)   # servers only, not DMs
    options     = @(
      @{ type = 1; name = 'raid'; description = 'Submit a raid PB'; options = @(
        @{ type = 3; name = 'raid'; description = 'Which raid and mode'; required = $true; choices = $raids },
        @{ type = 4; name = 'players'; description = 'Team size'; required = $true; choices = $sizes },
        $time, $raidShot, $rsn, $note) },
      @{ type = 1; name = 'boss'; description = 'Submit a boss PB'; options = @(
        @{ type = 3; name = 'boss'; description = 'Which boss'; required = $true; choices = $bosses },
        $bossTime, $shot, $rsn, $note) },
      @{ type = 1; name = 'waves'; description = 'Submit a Colosseum, Inferno or Fight Cave PB'; options = @(
        @{ type = 3; name = 'challenge'; description = 'Which one'; required = $true; choices = $waves },
        $time, $shot, $rsn, $note) }
    )
  }
)

$body = ConvertTo-Json -InputObject $commands -Depth 10
$uri = "https://discord.com/api/v10/applications/$ApplicationId/guilds/$ServerId/commands"
try {
  # Discord refuses requests (error 40333) unless the User-Agent starts with "DiscordBot".
  $result = Invoke-RestMethod -Method Put -Uri $uri -Headers @{ Authorization = "Bot $token" } -UserAgent 'DiscordBot (SoulBane-PBs, 1.0)' -ContentType 'application/json' -Body $body
  Write-Host "Registered /$(@($result).name -join ', /') in server $ServerId." -ForegroundColor Green
} catch {
  Write-Host "Discord refused: $($_.Exception.Message)" -ForegroundColor Red
  if ($_.ErrorDetails.Message) { Write-Host $_.ErrorDetails.Message }
}
