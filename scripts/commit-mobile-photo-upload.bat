@echo off
setlocal
cd /d %~dp0..

REM Mobile check photo - shrink before upload, one auto retry, friendly error, upload URL 10 min (+ version)
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.11\.27''','2026.11.29'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\app\common\file-utils.ts src\app\mobile\quick-donation\steps\photo-capture-step\photo-capture-step.component.ts src\server\s3.ts src\app\app-version.ts scripts\msg-mobile-photo-upload.txt scripts\commit-mobile-photo-upload.bat
git commit -F scripts\msg-mobile-photo-upload.txt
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
