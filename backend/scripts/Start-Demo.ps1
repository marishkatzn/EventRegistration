$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    & .\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=dev' '-Dspring-boot.run.arguments=--app.demo.seed=true'
    if ($LASTEXITCODE -ne 0) {
        throw "Demo backend exited with code $LASTEXITCODE"
    }
} finally {
    Pop-Location
}
