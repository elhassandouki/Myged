@echo off
setlocal
rem ==========================================================================
rem  E-docyra - retrait du kit Laravel inutilise et des pages de demonstration
rem  A lancer une seule fois, depuis le dossier Myged (double-clic).
rem  Les fichiers supprimes restent recuperables avec Git tant que vous
rem  n'avez pas fait de commit.
rem ==========================================================================
cd /d "%~dp0"
if not exist "backend\artisan" goto mauvais_dossier
if not exist "frontend\src" goto mauvais_dossier

echo.
echo  E-docyra : nettoyage du projet
echo  ------------------------------
echo  1. Backend  : kit Laravel inutilise (pages Inertia, inscription /register,
echo                reglages, Docker / Sail, outils JavaScript du kit, anciens tests)
echo  2. Frontend : pages de demonstration TailAdmin, langues allemande et
echo                espagnole, images et carte des pages de demonstration
echo  3. Composer : retrait des paquets inertia, fortify, wayfinder, chisel, sail
echo.
choice /c ON /m "Continuer (O = oui, N = non)"
if errorlevel 2 goto fin

echo.
echo [1/3] Backend
for %%P in (
  "resources\js"
  "resources\css"
  "resources\views\app.blade.php"
  "routes\settings.php"
  "app\Actions"
  "app\Concerns"
  "app\Http\Controllers\Settings"
  "app\Http\Requests"
  "app\Http\Middleware"
  "app\Providers\FortifyServiceProvider.php"
  "app\Console\Commands\InstallFeaturesCommand.php"
  "config\fortify.php"
  "config\inertia.php"
  "config\passkeys.php"
  "tests\Feature\Auth"
  "tests\Feature\Settings"
  "tests\Feature\DashboardTest.php"
  "tests\Feature\ExampleTest.php"
  "docker"
  "sail"
  "chisel.php"
  "chisel-paths.php"
  "components.json"
  "package.json"
  "package-lock.json"
  "vite.config.ts"
  "tsconfig.json"
  ".npmrc"
  "pnpm-workspace.yaml"
  "node_modules"
  "public\build"
  "public\hot"
  "bootstrap\cache\packages.php"
  "bootstrap\cache\services.php"
) do call :supprimer "backend\%%~P"

echo [2/3] Frontend
for %%P in (
  "src\pages\others"
  "src\pages\main\calendar"
  "src\pages\main\dashboard"
  "src\pages\main\forms"
  "src\pages\main\profile"
  "src\pages\main\tables"
  "src\pages\main\pages\blank"
  "src\pages\main\pages\index.tsx"
  "src\messages\de.json"
  "src\messages\es.json"
  "src\features\i18n\de.json"
  "src\features\i18n\es.json"
  "src\icons\flag-de.svg"
  "src\icons\flag-es.svg"
  "public\maplibre"
  "public\images\ai"
  "public\images\brand"
  "public\images\cards"
  "public\images\carousel"
  "public\images\chat"
  "public\images\country"
  "public\images\flag"
  "public\images\grid-image"
  "public\images\logistics"
  "public\images\payment-gateway"
  "public\images\product"
  "public\images\product-01"
  "public\images\task"
) do call :supprimer "frontend\%%~P"

echo [3/3] Composer (connexion Internet necessaire)
pushd backend
call composer remove inertiajs/inertia-laravel laravel/chisel laravel/fortify laravel/wayfinder
if errorlevel 1 goto composer_echec
call composer remove --dev laravel/sail
if errorlevel 1 goto composer_echec
call php artisan optimize:clear
popd

echo.
echo  Termine. Redemarrez "php artisan serve" et "npm run dev", puis verifiez
echo  la connexion. Vous pouvez supprimer ce fichier ensuite.
goto fin

:composer_echec
popd
echo.
echo  Les fichiers ont ete supprimes, mais le retrait des paquets Composer a echoue
echo  (connexion Internet ?). La plateforme fonctionne quand meme : les routes du
echo  kit restent desactivees. Relancez plus tard, dans le dossier backend :
echo    composer remove inertiajs/inertia-laravel laravel/chisel laravel/fortify laravel/wayfinder
echo    composer remove --dev laravel/sail
goto fin

:supprimer
if exist "%~1\*" (
  rmdir /s /q "%~1"
  echo   - %~1
) else if exist "%~1" (
  del /f /q "%~1"
  echo   - %~1
)
exit /b 0

:mauvais_dossier
echo Placez ce fichier dans le dossier Myged (celui qui contient backend et frontend).

:fin
echo.
pause
endlocal
