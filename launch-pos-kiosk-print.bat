@echo off
REM Launch Fizz & Brew Counter POS with 1-Click Silent 80mm Printing (--kiosk-printing)
set URL=http://localhost:3000

set CHROME_64="%ProgramFiles%\Google\Chrome\Application\chrome.exe"
set CHROME_32="%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
set EDGE_32="%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
set EDGE_64="%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if exist %CHROME_64% (
  start "" %CHROME_64% --kiosk-printing %URL%
  exit /b
)
if exist %CHROME_32% (
  start "" %CHROME_32% --kiosk-printing %URL%
  exit /b
)
if exist %EDGE_32% (
  start "" %EDGE_32% --kiosk-printing %URL%
  exit /b
)
if exist %EDGE_64% (
  start "" %EDGE_64% --kiosk-printing %URL%
  exit /b
)

echo Could not find Google Chrome or Microsoft Edge. Opening default browser...
start "" %URL%

