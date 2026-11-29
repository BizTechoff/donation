@echo off
setlocal
cd /d %~dp0..

REM User settings load once from DB at app start and sign-in (route planner position/zoom, sidebar mode survive refresh) (+ version)
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.11\.29\.02''','2026.11.29.03'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\app\services\user-settings.service.ts src\app\app.module.ts src\app\app.component.ts src\app\app-version.ts scripts\msg-mobile-map-position.txt scripts\commit-mobile-map-position.bat
git commit -F scripts\msg-mobile-map-position.txt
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
