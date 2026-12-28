$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$siteUrl = "http://localhost/stafe-palards_Rest_API/"
$healthUrl = "http://127.0.0.1:8000/api/health"
$mysqlLauncher = "C:\xampp\mysql_start.bat"
$apacheLauncher = "C:\xampp\apache_start.bat"
$backendLauncher = Join-Path $projectRoot "start-fastapi.bat"

function Test-TcpPort {
    param([int]$Port)
    return (Test-NetConnection 127.0.0.1 -Port $Port -InformationLevel Quiet -WarningAction SilentlyContinue)
}

function Wait-TcpPort {
    param([int]$Port, [string]$Service)
    for ($i = 0; $i -lt 60; $i++) {
        if (Test-TcpPort -Port $Port) { return }
        Start-Sleep -Seconds 1
    }
    throw "$Service did not start on port $Port. Start it in XAMPP and run this launcher again."
}

function Test-ApiHealth {
    try {
        $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
        return ($health.ok -and $health.data.database -eq "connected")
    } catch {
        return $false
    }
}

try {
    if (-not (Test-TcpPort -Port 3306)) {
        if (-not (Test-Path $mysqlLauncher)) {
            throw "XAMPP MySQL launcher was not found at $mysqlLauncher."
        }
        Write-Host "Starting XAMPP MySQL..."
        Start-Process -FilePath $mysqlLauncher
        Wait-TcpPort -Port 3306 -Service "MySQL"
    }

    if (-not (Test-TcpPort -Port 80)) {
        if (-not (Test-Path $apacheLauncher)) {
            throw "XAMPP Apache launcher was not found at $apacheLauncher."
        }
        Write-Host "Starting XAMPP Apache..."
        Start-Process -FilePath $apacheLauncher
        Wait-TcpPort -Port 80 -Service "Apache"
    }

    if (-not (Test-ApiHealth)) {
        if (Test-TcpPort -Port 8000) {
            throw "Port 8000 is occupied, but the FastAPI health check failed. Stop that server, then run start-project.bat again."
        }

        Write-Host "Starting FastAPI..."
        if (-not (Test-Path $backendLauncher)) {
            throw "FastAPI launcher was not found at $backendLauncher."
        }
        Start-Process -FilePath $backendLauncher -WorkingDirectory $projectRoot
        $apiReady = $false
        for ($i = 0; $i -lt 90; $i++) {
            if (Test-ApiHealth) {
                $apiReady = $true
                break
            }
            Start-Sleep -Seconds 1
        }
        if (-not $apiReady) {
            throw "FastAPI did not connect to MySQL within 90 seconds. Check the FastAPI and XAMPP MySQL windows for errors."
        }
    }

    Wait-TcpPort -Port 80 -Service "Apache"

    Write-Host "FastAPI, MySQL and Apache are ready. Opening the website..."
    Start-Process $siteUrl
} catch {
    Write-Host ""
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
