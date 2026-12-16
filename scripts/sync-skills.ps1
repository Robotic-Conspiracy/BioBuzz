# Copy canonical skills to the harness-specific folders.

$src = Join-Path $PSScriptRoot "..\.agents\skills"
$targets = @(
    "..\.opencode\skills",
    "..\.claude\skills",
    "..\.qwen\skills"
)

foreach ($target in $targets) {
    $dst = Join-Path $PSScriptRoot $target
    if (Test-Path $dst) { Remove-Item -Recurse -Force $dst }
    New-Item -ItemType Directory -Force $dst | Out-Null
    Copy-Item -Recurse -Force (Join-Path $src "*") $dst
    Write-Host "synced $target"
}
