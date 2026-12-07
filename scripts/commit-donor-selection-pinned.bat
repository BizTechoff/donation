@echo off
setlocal
cd /d %~dp0..

REM Donor selection - selected first (+ version 2026.12.06.02). Nothing is pushed.
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.12\.06\.01''','2026.12.06.02'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\app\app-version.ts src\shared\controllers\donor.controller.ts src\app\routes\modals\donor-selection-modal\donor-selection-modal.component.ts scripts\msg-donor-selection-pinned.txt scripts\commit-donor-selection-pinned.bat
git commit -F scripts\msg-donor-selection-pinned.txt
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
