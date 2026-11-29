@echo off
setlocal
cd /d %~dp0..

REM Donation/certificate modals - max file size from shared file-limits (no hard-coded 10485760) (+ version)
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.11\.29\.04''','2026.11.29.05'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\app\routes\modals\donation-details-modal\donation-details-modal.component.html src\app\routes\modals\certificate-details-modal\certificate-details-modal.component.html src\app\app-version.ts scripts\commit-yaakov-mobile-29-11.bat scripts\msg-file-limit-templates.txt scripts\commit-file-limit-templates.bat
git commit -F scripts\msg-file-limit-templates.txt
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
