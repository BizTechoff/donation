@echo off
setlocal
cd /d %~dp0..

REM Last donation - one rule (lastDonationsFor) for donor list screen and print/export; currency symbols from PayerService (+ version)
REM Run AFTER commit-file-limit-templates.bat
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.11\.29\.05''','2026.11.29.06'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\shared\controllers\donor-map.controller.ts src\app\app-version.ts scripts\msg-last-donation-unify.txt scripts\commit-last-donation-unify.bat
git commit -F scripts\msg-last-donation-unify.txt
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
