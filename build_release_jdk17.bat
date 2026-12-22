@echo off
rem Build release APK with JDK 17
set "JAVA_HOME=C:\Program Files\Java\jdk-17"
set "PATH=%JAVA_HOME%\bin;%PATH%"

cd /d "%~dp0"
echo Running web production build...
call npm run build
if %errorlevel% neq 0 (
    echo Error during npm run build. Aborting.
    exit /b %errorlevel%
)

echo Syncing web assets to Capacitor...
call npx cap sync android
if %errorlevel% neq 0 (
    echo Error during npx cap sync. Aborting.
    exit /b %errorlevel%
)

cd /d "%~dp0android"
echo Cleaning and building Android Release APK...
call gradlew.bat clean assembleRelease
if %errorlevel% neq 0 (
    echo Error during gradlew build. Aborting.
    exit /b %errorlevel%
)

echo Build successful! Release APK compiled at: android\app\build\outputs\apk\release\app-release.apk
pause
