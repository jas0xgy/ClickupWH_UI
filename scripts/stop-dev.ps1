param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot,
    [Parameter(Mandatory = $true)]
    [int]$ExcludeProcessId
)

$ErrorActionPreference = 'Stop'
$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$electronPath = Join-Path $ProjectRoot 'node_modules\electron\dist\electron.exe'
$scriptPaths = @(
    (Join-Path $ProjectRoot 'scripts\start-dev.cjs'),
    (Join-Path $ProjectRoot 'scripts\dev-electron.cjs'),
    (Join-Path $ProjectRoot 'node_modules\vite\bin\vite.js')
)
$patterns = @($scriptPaths | ForEach-Object {
    '(^|[\s"])' + [regex]::Escape($_) + '(?=[\s"]|$)'
})
$patterns += '(^|[\s"])' + [regex]::Escape($ProjectRoot) +
    '\\node_modules\\\.bin\\+\.\.\\vite\\bin\\vite\.js(?=[\s"]|$)'
$processes = @(Get-CimInstance Win32_Process)
$selected = @{}

foreach ($process in $processes) {
    if ($process.ProcessId -eq $ExcludeProcessId) { continue }
    if ($process.ExecutablePath -ieq $electronPath) {
        $selected[$process.ProcessId] = $process
    } elseif ($process.Name -ieq 'node.exe' -and $process.CommandLine) {
        $command = $process.CommandLine.Replace('/', '\')
        foreach ($pattern in $patterns) {
            if ($command -imatch $pattern) {
                $selected[$process.ProcessId] = $process
                break
            }
        }
    }
}

do {
    $added = $false
    foreach ($process in $processes) {
        if ($process.ProcessId -ne $ExcludeProcessId -and
            !$selected.ContainsKey($process.ProcessId) -and
            $selected.ContainsKey($process.ParentProcessId) -and
            $process.CreationDate -ge $selected[$process.ParentProcessId].CreationDate) {
            $selected[$process.ProcessId] = $process
            $added = $true
        }
    }
} while ($added)

foreach ($process in ($selected.Values | Sort-Object CreationDate -Descending)) {
    $current = Get-Process -Id $process.ProcessId -ErrorAction SilentlyContinue
    if (!$current) { continue }
    # Do not stop a different process if Windows has reused the PID.
    $ageDifference = $current.StartTime.ToUniversalTime() - $process.CreationDate.ToUniversalTime()
    if ([Math]::Abs($ageDifference.TotalMilliseconds) -ge 1) { continue }
    Write-Output "Stopping ClickUp development process PID $($process.ProcessId)."
    try {
        Stop-Process -Id $process.ProcessId -Force
    } catch {
        if (Get-Process -Id $process.ProcessId -ErrorAction SilentlyContinue) { throw }
    }
}

if ($selected.Count -eq 0) {
    Write-Output 'No running development processes found for this project.'
}
