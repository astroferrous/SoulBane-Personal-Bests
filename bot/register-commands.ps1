# Registers /pb in your Discord server. Run it once after creating the bot, and again if the raid list changes.
# It asks for the bot token; nothing is saved.
#
#   powershell -ExecutionPolicy Bypass -File .\register-commands.ps1 -ApplicationId 123... -ServerId 456...

param(
  [Parameter(Mandatory = $true)][string]$ApplicationId,
  [Parameter(Mandatory = $true)][string]$ServerId
)

$secure = Read-Host -Prompt 'Bot token (from the Bot page of the Discord Developer Portal)' -AsSecureString
$token = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

# The values match RAIDS in worker.js.
$raids = @(
  @{ name = 'Chambers of Xeric'; value = 'cox' },
  @{ name = 'Chambers of Xeric: Challenge Mode'; value = 'cox-cm' },
  @{ name = 'Theatre of Blood'; value = 'tob' },
  @{ name = 'Theatre of Blood: Hard Mode'; value = 'tob-hm' },
  @{ name = 'Tombs of Amascut'; value = 'toa' },
  @{ name = 'Tombs of Amascut: Expert Mode'; value = 'toa-expert' },
  @{ name = 'The Fractured Archive'; value = 'tfa' }
)
$commands = @(
  @{
    name        = 'pb'
    description = 'Submit a raid PB for the SoulBane PB site, with a screenshot'
    contexts    = @(0)   # servers only, not DMs
    options     = @(
      @{ type = 3; name = 'raid'; description = 'Which raid and mode'; required = $true; choices = $raids },
      @{ type = 4; name = 'players'; description = 'Team size (1 for solo)'; required = $true; min_value = 1; max_value = 100 },
      @{ type = 3; name = 'time'; description = 'Your time as it shows in game, like 14:28.8'; required = $true; max_length = 12 },
      @{ type = 11; name = 'screenshot'; description = 'Screenshot that shows the time, the team size and your RSN'; required = $true },
      @{ type = 3; name = 'rsn'; description = 'Your RSN. Needed the first time; after that the bot remembers it'; required = $false; max_length = 12 },
      @{ type = 3; name = 'note'; description = 'Anything the mod should know (optional)'; required = $false; max_length = 200 }
    )
  }
)

$body = ConvertTo-Json -InputObject $commands -Depth 8
$uri = "https://discord.com/api/v10/applications/$ApplicationId/guilds/$ServerId/commands"
try {
  # Discord refuses requests (error 40333) unless the User-Agent starts with "DiscordBot".
  $result = Invoke-RestMethod -Method Put -Uri $uri -Headers @{ Authorization = "Bot $token" } -UserAgent 'DiscordBot (SoulBane-PBs, 1.0)' -ContentType 'application/json' -Body $body
  Write-Host "Registered /$(@($result).name -join ', /') in server $ServerId." -ForegroundColor Green
} catch {
  Write-Host "Discord refused: $($_.Exception.Message)" -ForegroundColor Red
  if ($_.ErrorDetails.Message) { Write-Host $_.ErrorDetails.Message }
}
