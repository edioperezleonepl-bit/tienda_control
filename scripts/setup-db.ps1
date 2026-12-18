param(
    [string]$DbHost = "localhost",
    [int]$DbPort = 5432,
    [string]$DbUser = "postgres",
    [string]$DbName = "tienda_abarrotes",
    [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"
$env:PGCLIENTENCODING = "UTF8"

Write-Host "=== Configurando base de datos PostgreSQL '$DbName' en ${DbHost}:${DbPort} ===" -ForegroundColor Cyan

$psqlCmd = Get-Command psql -ErrorAction SilentlyContinue
if (-not $psqlCmd) {
    Write-Error "No se encontró 'psql' en el PATH. Instala PostgreSQL o agrega la carpeta bin al PATH."
}

$rootDir = Split-Path -Parent $PSScriptRoot
$schemaPath = Join-Path $rootDir "database\schema.sql"
$seedPath = Join-Path $rootDir "database\seed.sql"

Write-Host "1. Verificando o creando base de datos '$DbName'..."
$exists = & psql -h $DbHost -p $DbPort -U $DbUser -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$DbName';"
if ($LASTEXITCODE -ne 0) {
    Write-Error "Error conectando a PostgreSQL. Configura PGPASSWORD si es necesario o revisa el usuario."
}

if ($exists.Trim() -ne "1") {
    & psql -h $DbHost -p $DbPort -U $DbUser -d postgres -c "CREATE DATABASE $DbName;"
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Write-Host "   Base de datos creada." -ForegroundColor Green
}
else {
    Write-Host "   Base de datos ya existe." -ForegroundColor Yellow
}

Write-Host "2. Aplicando esquema (database/schema.sql)..."
& psql -h $DbHost -p $DbPort -U $DbUser -d $DbName -v ON_ERROR_STOP=1 -f $schemaPath
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not $SkipSeed) {
    Write-Host "3. Cargando datos iniciales (database/seed.sql)..."
    & psql -h $DbHost -p $DbPort -U $DbUser -d $DbName -v ON_ERROR_STOP=1 -f $seedPath
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "=== Listo. Base de datos '$DbName' configurada correctamente. ===" -ForegroundColor Green
