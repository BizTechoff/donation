@echo off
setlocal
cd /d %~dp0..

REM Global filters - "by donor" (+ version 2026.12.06.01). Nothing is pushed.
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.12\.06''','2026.12.06.01'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\app\app-version.ts src\shared\controllers\global-filter.controller.ts src\app\services\global-filter.service.ts src\app\components\global-filters\global-filters.component.ts src\app\components\global-filters\global-filters.component.html src\app\i18n\terms.he.ts src\app\i18n\terms.en.ts scripts\msg-global-filters-by-donor.txt scripts\commit-global-filters-by-donor.bat
git commit -F scripts\msg-global-filters-by-donor.txt
if errorlevel 1 goto fail
echo.
echo DONE - 1 commit created. Nothing pushed.
git log --oneline -1
goto end

:fail
echo.
echo FAILED - check the output above.

:end
endlocal
