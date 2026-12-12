# Genera las apps con los CLIs oficiales, instala dependencias y hace el commit de scaffolding.
# Uso (desde la raíz del repo, en PowerShell):
#   powershell -ExecutionPolicy Bypass -File scripts/bootstrap.ps1
# Se puede cortar y volver a correr: saltea lo que ya existe.
# Es una herramienta de arranque para el autor; el Runbook del README no depende de este script.

$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

# Función simple (sin param/[Parameter]): así PowerShell no interpreta flags como -w o -D
# como parámetros comunes (-WarningAction, -Debug) y los pasa tal cual al comando.
function Run {
  $exe = $args[0]
  $rest = @()   # siempre array: con un solo argumento, el splatting de un string escalar falla
  if ($args.Count -gt 1) { $rest = @($args[1..($args.Count - 1)]) }
  Write-Host "`n> $($args -join ' ')" -ForegroundColor Cyan
  & $exe @rest
  if ($LASTEXITCODE -ne 0) { throw "Falló: $($args -join ' ')" }
}

function SetPkg($dir, $key, $value, [switch] $Json) {
  Push-Location $dir
  if ($Json) { Run npm pkg set "$key=$value" --json } else { Run npm pkg set "$key=$value" }
  Pop-Location
}

# 0. Limpieza del plan anterior (Supabase/Railway) y requisitos
foreach ($old in 'railway.json', 'env') {
  if (Test-Path $old) { Remove-Item -Recurse -Force $old }
}
if ((Test-Path 'claude-config') -and -not (Test-Path '.claude')) {
  Write-Host "Falta renombrar claude-config a .claude (revisá los hooks y corré: Rename-Item claude-config .claude)" -ForegroundColor Yellow
  exit 1
}
# Workflow de CI: se instala desde la plantilla (las herramientas remotas no escriben en .github)
if ((Test-Path 'scripts/templates/github-ci.yml') -and -not (Test-Path '.github/workflows/ci.yml')) {
  New-Item -ItemType Directory -Force '.github/workflows' | Out-Null
  Move-Item 'scripts/templates/github-ci.yml' '.github/workflows/ci.yml'
}
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) { Run corepack enable }
$pnpmVersion = (& pnpm --version).Trim()
SetPkg '.' 'packageManager' "pnpm@$pnpmVersion"
if (-not (Test-Path .git)) { Run git init -b main }

# 1. Raíz y paquete compartido
Run pnpm add -D -w prettier typescript
Run pnpm --filter '@tc/shared' add zod

# 2. Web (Next.js). create-next-app exige que la carpeta padre exista y sea escribible.
New-Item -ItemType Directory -Force 'apps' | Out-Null
if (-not (Test-Path 'apps/web/package.json')) {
  Run pnpm dlx create-next-app@latest apps/web --ts --eslint --tailwind --app --src-dir `
    --import-alias '@/*' --use-pnpm --skip-install --disable-git --yes
}

# 3. API (NestJS)
if (-not (Test-Path 'apps/api/package.json')) {
  Run pnpm dlx '@nestjs/cli@latest' new api --directory apps/api --package-manager pnpm `
    --skip-git --skip-install --strict
}

# Los CLIs pueden dejar lockfiles o workspaces propios: el monorepo usa uno solo en la raíz.
foreach ($f in 'apps/web/pnpm-lock.yaml', 'apps/web/pnpm-workspace.yaml', 'apps/api/pnpm-lock.yaml', 'apps/api/pnpm-workspace.yaml') {
  if (Test-Path $f) { Remove-Item $f }
}
Run pnpm install

# 4. Dependencias de la API
Run pnpm --filter api add '@tc/shared@workspace:*' '@nestjs/config' '@nestjs/swagger' '@nestjs/throttler' `
  class-validator class-transformer cookie-parser '@node-rs/argon2' '@prisma/client@7.10.1' '@prisma/adapter-pg@7.10.1' pg dotenv
Run pnpm --filter api add -D 'prisma@7.10.1' '@types/pg' '@types/cookie-parser' '@faker-js/faker' tsx

# 5. Dependencias de la web
Run pnpm --filter web add '@tc/shared@workspace:*' '@tanstack/react-query' '@tanstack/react-virtual' `
  openapi-fetch zod clsx
Run pnpm --filter web add -D vitest '@vitejs/plugin-react' jsdom '@testing-library/react' `
  '@testing-library/user-event' '@testing-library/jest-dom' msw openapi-typescript '@playwright/test'

# 6. Scripts que usan las skills, los hooks y el CI
SetPkg 'apps/api' 'scripts.typecheck' 'tsc --noEmit -p tsconfig.json'
SetPkg 'apps/api' 'scripts.dev' 'nest start --watch'
SetPkg 'apps/api' 'scripts.db:seed' 'tsx prisma/seed.ts'
SetPkg 'apps/api' 'scripts.openapi:export' 'tsx scripts/export-openapi.ts'
foreach ($t in @{ lines = 85; statements = 85; functions = 85; branches = 75 }.GetEnumerator()) {
  SetPkg 'apps/api' "jest.coverageThreshold.global.$($t.Key)" $t.Value -Json
}
SetPkg 'apps/web' 'scripts.typecheck' 'next typegen && tsc --noEmit'
SetPkg 'apps/web' 'scripts.test' 'vitest run'
SetPkg 'apps/web' 'scripts.e2e' 'playwright test'
SetPkg 'apps/web' 'scripts.api:types' 'openapi-typescript ../../docs/openapi.json -o src/lib/api/schema.d.ts'

# 7. Prisma (la configuración para leer el .env de la raíz es la tarea 2 de 00-fundaciones)
if (-not (Test-Path 'apps/api/prisma/schema.prisma')) {
  Push-Location 'apps/api'
  Run pnpm exec prisma init --datasource-provider postgresql
  if (Test-Path '.env') { Remove-Item '.env' }   # se usa el .env de la raíz
  Pop-Location
}

# 8. Variables de entorno locales
if (-not (Test-Path '.env')) { Copy-Item '.env.example' '.env' }

# 9. Verificación y commit de scaffolding
Run pnpm --filter '@tc/shared' build
Run pnpm typecheck
Run pnpm exec prettier --write .
Run git add -A
Run git commit -m 'chore: scaffolding del monorepo (Next.js + NestJS + PostgreSQL)'

Write-Host "`nListo. Siguiente: pnpm db:up y abrir Claude Code ('implementá la siguiente tarea')." -ForegroundColor Green
