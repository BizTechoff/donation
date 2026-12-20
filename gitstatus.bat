@echo off
:: ============================================================
::  gitstatus.bat - shows pending files in a git project
::
::  Usage:  gitstatus [path|name] [-o] [-i N] [-f]
::    path   project folder - any folder inside it (root is found)
::    name   project name under %REPOS_BASE% (e.g. donation)
::    none   inside a project: that project's root;
::           outside any project: summary of every project under
::           %REPOS_BASE% that has something waiting (changes/push/pull)
::    -o     Online watch until ESC - refreshes the moment something
::           changes in the project (needs gitstatus-wait.ps1 next to
::           this file or in %REPOS_BASE%; without it - every N seconds)
::    -i N   fallback refresh in seconds, also for remote changes with -f
::           (default 30)
::    -f     fetch remote before each refresh
:: ============================================================
setlocal EnableDelayedExpansion
chcp 65001 >nul
:: this script's folder - taken before "shift" moves %0 away
set "SCRIPT_DIR=%~dp0"

set "PROJ="
set "WATCH=0"
set "FETCH=0"
set "INTERVAL=30"
:: where all the projects live
set "REPOS_BASE=C:\repos"

:: ---------- args ----------
:parse
if "%~1"=="" goto parsed
if /i "%~1"=="-o" goto arg_watch
if /i "%~1"=="--online" goto arg_watch
if /i "%~1"=="-f" goto arg_fetch
if /i "%~1"=="-i" goto arg_interval
set "PROJ=%~1"
shift
goto parse

:arg_watch
set "WATCH=1"
shift
goto parse

:arg_fetch
set "FETCH=1"
shift
goto parse

:arg_interval
set "INTERVAL=%~2"
shift
shift
goto parse

:parsed
:: no path: current folder if it is inside a project, else scan all projects
if "%PROJ%"=="" (
    git rev-parse --is-inside-work-tree >nul 2>&1
    if errorlevel 1 goto scan_all
    set "PROJ=%CD%"
)

:: a bare name -> project under REPOS_BASE
if not exist "%PROJ%" if exist "%REPOS_BASE%\%PROJ%" set "PROJ=%REPOS_BASE%\%PROJ%"

if not exist "%PROJ%" (
    echo [ERROR] Folder not found: %PROJ%
    exit /b 1
)

pushd "%PROJ%"

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Not a git repository: %PROJ%
    popd
    exit /b 1
)

:: go up to the project root (works from any subfolder)
for /f "delims=" %%r in ('git rev-parse --show-toplevel') do set "TOP=%%r"
popd
pushd "%TOP%"

:: ---------- run ----------
if "%WATCH%"=="0" (
    call :show
    set "SUM_WATCH="
    call :summary_line
    goto done
)

:: ANSI escape char (Windows 10+) - for in-place cursor control
for /f %%a in ('echo prompt $E^| cmd') do set "ESC=%%a"
set "CUR=%TEMP%\gitstatus_%RANDOM%_cur.txt"
set "PREV=%TEMP%\gitstatus_%RANDOM%_prev.txt"
set "CHANGED=--:--:--"
:: refresh on change (event) when the helper exists, else every N seconds.
:: one helper for all copies: next to this script, else in REPOS_BASE
set "WAITER=%SCRIPT_DIR%gitstatus-wait.ps1"
if not exist "%WAITER%" set "WAITER=%REPOS_BASE%\gitstatus-wait.ps1"
set "MODE=on change"
if not exist "%WAITER%" set "MODE=every %INTERVAL%s"
type nul > "%PREV%"
cls

:loop
call :show > "%CUR%"
fc /b "%CUR%" "%PREV%" >nul 2>&1
if errorlevel 1 (
    copy /y "%CUR%" "%PREV%" >nul
    set "CHANGED=!TIME:~0,8!"
)
:: full redraw every round - cls always works (ANSI codes can get switched
:: off by programs that run in between, and then the output kept growing)
cls
type "%CUR%"
echo.
set "SUM_WATCH=%MODE%"
set "SUM_CHANGED=!CHANGED!"
set "SUM_CHECKED=!TIME:~0,8!"
call :summary_line
if exist "%WAITER%" (
    call :wait_change %INTERVAL%
) else (
    call :wait_esc %INTERVAL%
)
if errorlevel 1 goto stop
goto loop

:stop
echo.
del "%CUR%" "%PREV%" >nul 2>&1

:done
popd
endlocal
exit /b 0


:: ============================================================
::  :scan_all  - one line per project under REPOS_BASE that has
::               something waiting: changed files / to push / to pull
:: ============================================================
:scan_all
if not exist "%REPOS_BASE%" (
    echo [ERROR] Folder not found: %REPOS_BASE%
    exit /b 1
)
echo.
echo ============================================================
echo  Projects with something waiting under %REPOS_BASE%
if "%FETCH%"=="1" (echo  ^(fetched from remote^)) else (echo  ^(local view - add -f to fetch from remote first^))
echo ============================================================
set "FOUND=0"
for /d %%d in ("%REPOS_BASE%\*") do (
    if exist "%%d\.git" call :summary "%%d"
)
echo.
if "!FOUND!"=="0" echo  Nothing waiting - all clean.
echo  Details for one project:  gitstatus ^<name^>
endlocal
exit /b 0

:summary
pushd "%~1"
if "%FETCH%"=="1" git fetch --prune --quiet 2>nul
set "S_BR="
for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "S_BR=%%b"
set "S_CH=0"
for /f %%n in ('git status --porcelain 2^>nul ^| find /c /v ""') do set "S_CH=%%n"
set "S_UP=0"
set "S_DOWN=0"
set "S_NOUP="
git rev-parse --abbrev-ref --symbolic-full-name @{u} >nul 2>&1
if errorlevel 1 (
    set "S_NOUP= [no upstream]"
) else (
    for /f "tokens=1,2" %%a in ('git rev-list --left-right --count HEAD...@{u}') do (
        set "S_UP=%%a"
        set "S_DOWN=%%b"
    )
)
set "S_SHOW=0"
if not "!S_CH!"=="0" set "S_SHOW=1"
if not "!S_UP!"=="0" set "S_SHOW=1"
if not "!S_DOWN!"=="0" set "S_SHOW=1"
if "!S_SHOW!"=="0" goto summary_end
:: outside any ( ) block - a folder name with ")" would break it
set "FOUND=1"
echo  %~nx1  [!S_BR!]  changed: !S_CH!  to push: !S_UP!  to pull: !S_DOWN!!S_NOUP!
:summary_end
popd
exit /b 0


:: ============================================================
::  :summary_line - one colored line under the status: branch, push/pull,
::                  staged/modified/untracked, and in watch mode the times.
::  Colors via PowerShell Write-Host (console colors, not ANSI codes), so
::  they survive cls and programs that switch ANSI off. Values come from
::  the SUM_* variables that :show fills.
:: ============================================================
:summary_line
echo.
powershell -NoProfile -Command "$u=$env:SUM_UP; $d=$env:SUM_DOWN; $s=[int]$env:SUM_ST; $m=[int]$env:SUM_MOD; $n=[int]$env:SUM_UNT; function W($t,$c){ Write-Host $t -NoNewline -ForegroundColor $c }; function C($l,$v,$c){ W (' '+$l+' ') Gray; if($v -eq '-'){ W '-' DarkGray } elseif([int]$v -gt 0){ W $v $c } else { W '0' DarkGray } }; Write-Host (' '+$env:SUM_BR+' ') -NoNewline -ForegroundColor White -BackgroundColor DarkCyan; $sync = ($u -eq '0' -or $u -eq '-') -and ($d -eq '0' -or $d -eq '-'); if($sync -and $s -eq 0 -and $m -eq 0 -and $n -eq 0){ W '  CLEAN - nothing to commit, push or pull' Green; if($u -eq '-'){ W ' (no upstream)' DarkGray } } else { C 'push' $u Cyan; C 'pull' $d Red; W '  |' DarkGray; C 'staged' $s Green; C 'modified' $m Yellow; C 'untracked' $n Magenta }; if($env:SUM_WATCH){ W ('  |  changed '+$env:SUM_CHANGED.Trim()+'  checked '+$env:SUM_CHECKED.Trim()+'  '+$env:SUM_WATCH+'  ESC=exit') DarkGray }; Write-Host ''"
exit /b 0


:: ============================================================
::  :wait_change N - waits for a change in the project (or N seconds),
::                   returns 1 if ESC pressed
:: ============================================================
:wait_change
powershell -NoProfile -ExecutionPolicy Bypass -File "%WAITER%" -Root "%CD%" -Seconds %1
exit /b %errorlevel%


:: ============================================================
::  :wait_esc N  - waits N seconds, returns 1 if ESC pressed
:: ============================================================
:wait_esc
powershell -NoProfile -Command "$t=(Get-Date).AddSeconds(%1); while((Get-Date) -lt $t){ $k=$false; try{ $k=[Console]::KeyAvailable }catch{}; if($k){ if([Console]::ReadKey($true).Key -eq 'Escape'){ exit 1 } }; Start-Sleep -Milliseconds 100 }; exit 0"
exit /b %errorlevel%


:: ============================================================
::  :show  - prints the full status once
:: ============================================================
:show
if "%FETCH%"=="1" git fetch --prune --quiet 2>nul

for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD') do set "BRANCH=%%b"
for /f "delims=" %%r in ('git rev-parse --show-toplevel') do set "ROOT=%%r"

set "HAS_UP=1"
git rev-parse --abbrev-ref --symbolic-full-name @{u} >nul 2>&1
if errorlevel 1 set "HAS_UP=0"

:: for the summary line ("-" = no upstream)
set "SUM_BR=%BRANCH%"
set "SUM_UP=-"
set "SUM_DOWN=-"

echo.
echo ============================================================
echo  Project : %ROOT%
echo  Branch  : %BRANCH%
if "%HAS_UP%"=="0" (
    echo  Remote  : [no upstream]
) else (
    for /f "tokens=1,2" %%a in ('git rev-list --left-right --count HEAD...@{u}') do (
        echo  Remote  : %%a to push ^| %%b to pull
        set "SUM_UP=%%a"
        set "SUM_DOWN=%%b"
    )
)
echo ============================================================

echo.
echo [STAGED - ready to commit]
set "N=0"
for /f "delims=" %%f in ('git -c core.quotepath^=off diff --cached --name-status 2^>nul') do (
    echo    %%f
    set /a N+=1
)
if !N!==0 echo    (none)
set "SUM_ST=!N!"

echo.
echo [MODIFIED - not staged]
set "N=0"
for /f "delims=" %%f in ('git -c core.quotepath^=off diff --name-status 2^>nul') do (
    echo    %%f
    set /a N+=1
)
if !N!==0 echo    (none)
set "SUM_MOD=!N!"

echo.
echo [UNTRACKED - new files]
set "N=0"
for /f "delims=" %%f in ('git -c core.quotepath^=off ls-files --others --exclude-standard') do (
    echo    %%f
    set /a N+=1
)
if !N!==0 echo    (none)
set "SUM_UNT=!N!"

if "%HAS_UP%"=="0" exit /b 0

echo.
echo [COMMITS - not pushed]
set "N=0"
for /f "delims=" %%c in ('git log @{u}..HEAD --oneline') do (
    echo    %%c
    set /a N+=1
)
if !N!==0 echo    (none)

echo.
echo [COMMITS - incoming, not pulled]
set "N=0"
for /f "delims=" %%c in ('git log HEAD..@{u} --oneline') do (
    echo    %%c
    set /a N+=1
)
if !N!==0 echo    (none)
exit /b 0