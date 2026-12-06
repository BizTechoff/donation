@echo off
setlocal
cd /d %~dp0..

REM Global filters alignment (+ version 2026.12.06). Nothing is pushed.
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.12\.02\.01''','2026.12.06'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\app\app-version.ts src\app\components\global-filters\global-filters.component.scss scripts\msg-global-filters-align.txt scripts\commit-global-filters-align.bat
git commit -F scripts\msg-global-filters-align.txt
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
