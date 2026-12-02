@echo off
setlocal
cd /d %~dp0..

REM Maps: English map + "my location" button (+ version 2026.12.02.01). Nothing is pushed.
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.12\.02''','2026.12.02.01'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\app\app-version.ts src\app\services\geo.service.ts src\app\mobile\route-planner\route-planner.component.ts src\app\mobile\route-planner\route-planner.component.html src\app\mobile\route-planner\route-planner.component.scss scripts\msg-maps-english-my-location.txt scripts\commit-maps.bat
git commit -F scripts\msg-maps-english-my-location.txt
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
