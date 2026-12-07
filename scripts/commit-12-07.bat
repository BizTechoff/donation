@echo off
setlocal
cd /d %~dp0..

REM 1) Donor selection - selected first  2) Global filters match mode (+ version 2026.12.07). Nothing is pushed.
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.12\.06\.01''','2026.12.07'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\app\app-version.ts src\shared\controllers\donor.controller.ts src\app\routes\modals\donor-selection-modal\donor-selection-modal.component.ts scripts\msg-donor-selection-pinned.txt scripts\commit-donor-selection-pinned.bat scripts\commit-12-07.bat
git commit -F scripts\msg-donor-selection-pinned.txt
if errorlevel 1 goto fail
git add -- src\shared\controllers\global-filter.controller.ts src\app\services\global-filter.service.ts src\app\components\global-filters\global-filters.component.html src\app\i18n\terms.he.ts src\app\i18n\terms.en.ts scripts\msg-global-filters-match-mode.txt
git commit -F scripts\msg-global-filters-match-mode.txt
if errorlevel 1 goto fail
echo.
echo DONE - 2 commits created. Nothing pushed.
git log --oneline -2
goto end

:fail
echo.
echo FAILED - check the output above.

:end
endlocal
