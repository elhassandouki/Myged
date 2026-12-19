<?php

namespace App\Support;

use Symfony\Component\Process\PhpExecutableFinder;
use Symfony\Component\Process\Process;
use Throwable;

/**
 * Lance une commande artisan en arrière-plan, sans attendre sa fin
 * (Windows et Linux). Utilisé par « Sauvegarder maintenant » pour démarrer la
 * sauvegarde tout de suite, sans dépendre du planificateur.
 */
class BackgroundArtisan
{
    /** @param  list<string>  $arguments  ex. ['myged:backup', '--pending'] */
    public static function start(array $arguments): bool
    {
        if (app()->runningUnitTests() || ! config('myged.backup.launch_immediately', true)) {
            return false;
        }

        $php = self::phpBinary();
        if (! $php) {
            return false;
        }

        try {
            $process = new Process([$php, base_path('artisan'), ...$arguments], base_path(), null, null, null);
            $process->disableOutput();
            // Le processus continue après la fin de la requête HTTP
            $process->setOptions(['create_new_console' => true]);
            $process->start();

            return true;
        } catch (Throwable $exception) {
            report($exception);

            return false;
        }
    }

    /** Exécutable PHP en ligne de commande (PHP_CLI_PATH dans .env pour le forcer). */
    public static function phpBinary(): ?string
    {
        $configured = config('myged.backup.php_binary');
        if (filled($configured)) {
            return (string) $configured;
        }

        $php = (new PhpExecutableFinder)->find(false);
        if (! $php) {
            return null;
        }
        // Sous Apache (mod_php), PHP_BINARY désigne le serveur web et non php.exe
        $name = strtolower(pathinfo($php, PATHINFO_FILENAME));

        return str_starts_with($name, 'php') ? $php : null;
    }
}
