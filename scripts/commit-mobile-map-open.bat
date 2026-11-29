@echo off
setlocal
cd /d %~dp0..

REM Mobile route map - placeholder no longer covers the map (long-press new donor without audience) (+ version)
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.11\.29''','2026.11.29.02'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\app\mobile\route-planner\route-planner.component.scss src\app\app-version.ts scripts\msg-mobile-map-open.txt scripts\commit-mobile-map-open.bat
git commit -F scripts\msg-mobile-map-open.txt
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
