@echo off
setlocal
cd /d %~dp0..

REM Israel 26.11 - last donation in donor print/export like screen; campaign in donations report details; donor-selection search focus (+ version)
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.11\.23''','2026.11.27'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\shared\controllers\donor-map.controller.ts src\app\route\donor-list\donor-list.component.ts src\app\route\reports\reports.component.ts src\app\route\reports\reports.component.html src\app\routes\modals\donor-selection-modal\donor-selection-modal.component.ts src\app\app-version.ts scripts\msg-israel-fixes-27-11.txt scripts\commit-israel-fixes-27-11.bat
git commit -F scripts\msg-israel-fixes-27-11.txt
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
