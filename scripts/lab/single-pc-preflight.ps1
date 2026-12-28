#requires -Version 5.1
[CmdletBinding()]
param(
    [string]$SoftwareRoot = 'E:/RM/official-2026',
    [string]$OutputPath
)

# Read-only inspection; -OutputPath only writes the requested report.
$ErrorActionPreference = 'Stop'
$workspaceRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$warnings = New-Object 'System.Collections.Generic.List[string]'
$notes = @(
    '这是官方目标网络拓扑的预检，不是官方支持同机部署的证明。',
    '程序正在运行或端口正在监听，不等于已经收包、登录机器人或收到真实裁判数据。',
    '本脚本不会修改网卡或防火墙，不会启动软件，也不会读取凭据。'
)

$softwareFiles = @()
if (Test-Path -LiteralPath $SoftwareRoot -PathType Container) {
    try {
        $softwareFiles = @(Get-ChildItem -LiteralPath $SoftwareRoot -Recurse -File -ErrorAction Stop |
            Where-Object { $_.Name -ieq 'RoboMasterEngine.exe' -or $_.Name -ieq 'RoboMasterClient.exe' } |
            ForEach-Object { [pscustomobject]@{ Name = $_.Name; Path = $_.FullName; Bytes = $_.Length } })
    } catch { $warnings.Add(('官方软件目录读取失败：' + $_.Exception.Message)) }
} else { $warnings.Add(('官方软件目录尚不存在：' + $SoftwareRoot)) }

$officialSoftware = @('RoboMasterEngine.exe', 'RoboMasterClient.exe') | ForEach-Object {
    $name = $_
    $matches = @($softwareFiles | Where-Object { $_.Name -ieq $name })
    [pscustomobject]@{ Name = $name; Found = ($matches.Count -gt 0); Files = $matches }
}
$clientPath = Join-Path $workspaceRoot 'RMUC_CustomClient_2027.exe'
$legacyClientPath = Join-Path $workspaceRoot 'RMUC_CustomClient_2026.exe'
if ((-not (Test-Path -LiteralPath $clientPath -PathType Leaf)) -and (Test-Path -LiteralPath $legacyClientPath -PathType Leaf)) {
    $clientPath = $legacyClientPath
}
$localClient = [pscustomobject]@{ Path = $clientPath; Found = (Test-Path -LiteralPath $clientPath -PathType Leaf) }
$officialProcesses = @(Get-Process -Name RoboMasterEngine,RoboMasterClient -ErrorAction SilentlyContinue |
    ForEach-Object { [pscustomobject]@{ Name = $_.ProcessName; ProcessId = $_.Id } })

$networkInspectionSucceeded = $false
$ipv4 = @()
try {
    $adapters = @(Get-NetAdapter -IncludeHidden -ErrorAction Stop)
    $ipv4 = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop | ForEach-Object {
        $address = $_
        $adapter = $adapters | Where-Object { $_.ifIndex -eq $address.InterfaceIndex } | Select-Object -First 1
        [pscustomobject]@{
            InterfaceAlias = $address.InterfaceAlias
            InterfaceIndex = $address.InterfaceIndex
            IPAddress = $address.IPAddress
            PrefixLength = $address.PrefixLength
            AddressState = [string]$address.AddressState
            AdapterStatus = $(if ($null -ne $adapter) { [string]$adapter.Status } else { 'Unavailable' })
        }
    })
    $networkInspectionSucceeded = $true
} catch { $warnings.Add(('IPv4 网卡检查不可用：' + $_.Exception.Message)) }
$targetAddresses = @('192.168.1.2', '192.168.12.1', '192.168.12.2') | ForEach-Object {
    $target = $_
    [pscustomobject]@{
        IPAddress = $target
        Present = $(if ($networkInspectionSucceeded) { @($ipv4 | Where-Object { $_.IPAddress -eq $target }).Count -gt 0 } else { $null })
    }
}

function Get-ListenerReport {
    param([string]$Protocol, [int]$Port)
    try {
        # Query endpoints first, then filter, so a missing port is a normal result.
        if ($Protocol -eq 'TCP') {
            $endpoints = @(Get-NetTCPConnection -ErrorAction Stop | Where-Object { $_.LocalPort -eq $Port -and $_.State -eq 'Listen' })
        } else {
            $endpoints = @(Get-NetUDPEndpoint -ErrorAction Stop | Where-Object { $_.LocalPort -eq $Port })
        }
        $listeners = @($endpoints | ForEach-Object {
            $process = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue
            [pscustomobject]@{
                LocalAddress = $_.LocalAddress
                LocalPort = $_.LocalPort
                ProcessId = $_.OwningProcess
                ProcessName = $(if ($null -ne $process) { $process.ProcessName } else { 'Unavailable' })
            }
        })
        return [pscustomobject]@{ Protocol = $Protocol; Port = $Port; InspectionSucceeded = $true; Listeners = $listeners }
    } catch {
        $warnings.Add(($Protocol + ' ' + $Port + ' 端口检查不可用：' + $_.Exception.Message))
        return [pscustomobject]@{ Protocol = $Protocol; Port = $Port; InspectionSucceeded = $false; Listeners = @() }
    }
}
$ports = @((Get-ListenerReport -Protocol TCP -Port 3333), (Get-ListenerReport -Protocol UDP -Port 3334))
$report = [pscustomobject]@{
    CheckedAt = (Get-Date).ToString('o')
    SoftwareRoot = $SoftwareRoot
    WorkspaceRoot = $workspaceRoot
    OfficialSoftware = @($officialSoftware)
    LocalClient = $localClient
    OfficialProcesses = $officialProcesses
    NetworkInspectionSucceeded = $networkInspectionSucceeded
    IPv4Interfaces = $ipv4
    TargetAddresses = @($targetAddresses)
    Ports = $ports
    Notes = $notes
    Warnings = @($warnings.ToArray())
}

Write-Host '=== 单机软件环境预检（只读） ==='
Write-Host ('官方软件目录：' + $SoftwareRoot)
foreach ($software in $officialSoftware) {
    Write-Host ($software.Name + '：' + $(if ($software.Found) { '已找到' } else { '未找到' }))
    foreach ($file in $software.Files) { Write-Host ('  ' + $file.Path) }
}
Write-Host ('本项目 EXE：' + $(if ($localClient.Found) { '已找到' } else { '未找到' }) + '，' + $clientPath)
Write-Host '官方进程：'
if ($officialProcesses.Count -eq 0) { Write-Host '  未运行' }
else { $officialProcesses | Format-Table -AutoSize | Out-Host }
Write-Host 'IPv4 网卡：'
if ($ipv4.Count -eq 0) { Write-Host '  无可用结果，请检查下方警告' }
else { $ipv4 | Format-Table -AutoSize | Out-Host }
foreach ($target in $targetAddresses) {
    Write-Host ($target.IPAddress + '：' + $(if ($null -eq $target.Present) { '检查不可用' } elseif ($target.Present) { '存在' } else { '不存在' }))
}
foreach ($port in $ports) {
    Write-Host ($port.Protocol + ' ' + $port.Port + '：' + $(if (-not $port.InspectionSucceeded) { '检查不可用' } elseif ($port.Listeners.Count -eq 0) { '未监听' } else { '有监听' }))
    if ($port.Listeners.Count -gt 0) { $port.Listeners | Format-Table -AutoSize | Out-Host }
}
foreach ($note in $notes) { Write-Host ('说明：' + $note) }
foreach ($warning in $warnings) { Write-Host ('警告：' + $warning) }
if ($OutputPath) {
    $resolvedOutput = [IO.Path]::GetFullPath($OutputPath)
    $outputDirectory = [IO.Path]::GetDirectoryName($resolvedOutput)
    if (-not (Test-Path -LiteralPath $outputDirectory)) { [IO.Directory]::CreateDirectory($outputDirectory) | Out-Null }
    [IO.File]::WriteAllText($resolvedOutput, ($report | ConvertTo-Json -Depth 8), (New-Object Text.UTF8Encoding($true)))
    Write-Host ('JSON 报告：' + $resolvedOutput)
}
