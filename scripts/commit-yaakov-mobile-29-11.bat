@echo off
setlocal
cd /d %~dp0..

REM Yaakov mobile 29.11 - 3 commits by subject: recent donors 20, file upload in donation, map default center (+ version)
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.11\.29\.03''','2026.11.29.04'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail

git add -- src\app\mobile\quick-donation\steps\donor-select-step\donor-select-step.component.ts scripts\msg-yaakov-4-recent.txt
git commit -F scripts\msg-yaakov-4-recent.txt
if errorlevel 1 goto fail

git add -- src\app\routes\modals\donation-details-modal\donation-details-modal.component.html src\app\routes\modals\certificate-details-modal\certificate-details-modal.component.html src\shared\utils\file-limits.ts src\shared\controllers\file.controller.ts src\app\common\file-utils.ts src\app\components\file-upload\file-upload.component.ts src\app\mobile\quick-donation\steps\photo-capture-step\photo-capture-step.component.html src\app\mobile\quick-donation\steps\photo-capture-step\photo-capture-step.component.scss src\app\mobile\quick-donation\steps\photo-capture-step\photo-capture-step.component.ts scripts\msg-yaakov-5-file.txt
git commit -F scripts\msg-yaakov-5-file.txt
if errorlevel 1 goto fail

git add -- src\app\mobile\route-planner\route-planner.component.ts src\app\app-version.ts scripts\msg-yaakov-map-center.txt scripts\commit-yaakov-mobile-29-11.bat
git commit -F scripts\msg-yaakov-map-center.txt
if errorlevel 1 goto fail

echo.
echo DONE - 3 commits created. Nothing pushed.
git log --oneline -3
goto end

:fail
echo.
echo FAILED - check the output above.

:end
endlocal
