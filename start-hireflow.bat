@echo off
net start MongoDB >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5000 :5173" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
start "HireFlow Server" /D "C:\Users\A\Downloads\hireflow-mern\hireflow\server" cmd /k "npm run dev"
start "HireFlow Client" /D "C:\Users\A\Downloads\hireflow-mern\hireflow\client" cmd /k "npm run dev"
timeout /t 4 /nobreak >nul
start "" "http://localhost:5173"
