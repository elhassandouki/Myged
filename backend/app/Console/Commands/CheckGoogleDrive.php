<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Diagnostic de la liaison Google Drive des sauvegardes.
 *
 *   php artisan myged:google-drive-check
 *
 * Vérifie, sans jamais afficher les valeurs secrètes :
 *   1. les trois variables GOOGLE_DRIVE_* dans backend/.env (absentes, vides, en double,
 *      mal nommées) et ce que Laravel lit réellement ;
 *   2. la connexion à Google (identifiants, jeton, Google Drive API activée, droits) ;
 *   3. l'accès au dossier des sauvegardes sur le Drive.
 */
class CheckGoogleDrive extends Command
{
    protected $signature = 'myged:google-drive-check';

    protected $description = 'Vérifie la liaison Google Drive des sauvegardes (sans afficher les secrets)';

    private const KEYS = [
        'GOOGLE_DRIVE_CLIENT_ID' => 'client_id',
        'GOOGLE_DRIVE_CLIENT_SECRET' => 'client_secret',
        'GOOGLE_DRIVE_REFRESH_TOKEN' => 'refresh_token',
    ];

    private bool $ok = true;

    /** Valeur effective de chaque variable dans le .env (jamais affichée). */
    private array $envValues = [];

    public function handle(): int
    {
        $this->line('');
        $this->info('1. Fichier backend/.env');
        $this->checkEnvFile();

        $this->line('');
        $this->info('2. Ce que la plateforme lit');
        $configured = $this->checkConfig();

        if ($configured) {
            $this->line('');
            $this->info('3. Connexion à Google');
            $this->checkConnection();
        }

        $this->line('');
        if ($this->ok) {
            $this->info('Tout est en ordre. Lancez « Sauvegarder maintenant » : la carte Google Drive passera à « À jour ».');

            return self::SUCCESS;
        }
        $this->warn('Corrigez les points signalés ci-dessus, puis : php artisan config:clear et relancez cette commande.');

        return self::FAILURE;
    }

    private function checkEnvFile(): void
    {
        $path = $this->laravel->environmentFilePath();
        if (! is_file($path)) {
            $this->problem('   Le fichier backend/.env est introuvable ('.$path.').');

            return;
        }

        $lines = preg_split('/\R/', (string) file_get_contents($path)) ?: [];
        $found = array_fill_keys(array_keys(self::KEYS), []);
        $otherGoogle = [];

        foreach ($lines as $index => $raw) {
            $line = trim($raw);
            if (preg_match('/^#\s*(GOOGLE_DRIVE_[A-Z_]+)\s*=/', $line, $m) && isset($found[$m[1]])) {
                $this->warn("   Ligne ".($index + 1)." : {$m[1]} est en commentaire (le # au début la désactive).");

                continue;
            }
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            if (! preg_match('/^(?:export\s+)?([A-Za-z0-9_.]+)\s*=(.*)$/', $line, $m)) {
                continue;
            }
            [$name, $value] = [$m[1], $m[2]];
            if (isset($found[$name])) {
                $found[$name][] = ['line' => $index + 1, 'value' => self::cleanValue($value), 'raw' => $value];
            } elseif (stripos($name, 'GOOGLE') !== false && $name !== 'GOOGLE_DRIVE_FOLDER') {
                $otherGoogle[] = $name.' (ligne '.($index + 1).')';
            }
        }

        foreach ($found as $name => $entries) {
            if ($entries === []) {
                $this->problem("   {$name} : absente du fichier.");

                continue;
            }
            // Laravel garde la DERNIÈRE ligne quand une variable est écrite plusieurs fois
            $effective = end($entries);
            $this->envValues[$name] = $effective['value'];
            if (count($entries) > 1) {
                $lineNumbers = implode(', ', array_column($entries, 'line'));
                $this->warn("   {$name} : écrite ".count($entries)." fois (lignes {$lineNumbers}). Seule la dernière (ligne {$effective['line']}) compte : supprimez les autres.");
                if ($effective['value'] === '') {
                    $this->ok = false;
                }
            }
            if ($effective['value'] === '') {
                $this->problem("   {$name} : vide (ligne {$effective['line']}).");

                continue;
            }
            $this->line("   <fg=green>✔</> {$name} : renseignée (ligne {$effective['line']}, ".mb_strlen($effective['value']).' caractères)'.$this->shapeHint($name, $effective['value'], $effective['raw']));
        }

        $missing = array_filter($found, fn (array $entries) => $entries === [] || end($entries)['value'] === '');
        if ($missing !== []) {
            $this->lookElsewhere();
        }

        if ($otherGoogle !== []) {
            $this->warn('   Variables au nom différent, ignorées par la plateforme : '.implode(', ', $otherGoogle).'.');
            $this->warn('   Les noms attendus sont exactement : '.implode(', ', array_keys(self::KEYS)).'.');
        }
    }

    /**
     * Valeurs saisies dans un autre fichier que backend/.env (erreur fréquente).
     * Seule la présence d'une valeur est vérifiée ; rien n'est affiché.
     */
    private function lookElsewhere(): void
    {
        $backend = $this->laravel->environmentPath();
        $project = dirname($backend);
        $candidates = [
            '.env.example' => $backend.DIRECTORY_SEPARATOR.'.env.example',
            '.env à la racine du projet' => $project.DIRECTORY_SEPARATOR.'.env',
            'frontend/.env' => $project.DIRECTORY_SEPARATOR.'frontend'.DIRECTORY_SEPARATOR.'.env',
            'frontend/.env.local' => $project.DIRECTORY_SEPARATOR.'frontend'.DIRECTORY_SEPARATOR.'.env.local',
        ];

        foreach ($candidates as $label => $path) {
            if (! is_file($path)) {
                continue;
            }
            $filled = [];
            foreach (preg_split('/\R/', (string) file_get_contents($path)) ?: [] as $raw) {
                if (preg_match('/^\s*(?:export\s+)?(GOOGLE_DRIVE_(?:CLIENT_ID|CLIENT_SECRET|REFRESH_TOKEN))\s*=(.*)$/', $raw, $m)
                    && self::cleanValue($m[2]) !== '') {
                    $filled[$m[1]] = true;
                }
            }
            if ($filled === []) {
                continue;
            }
            $this->problem('   Des valeurs GOOGLE_DRIVE_* sont remplies dans '.$label.' ('.implode(', ', array_keys($filled)).'). La plateforme ne lit que backend/.env : déplacez-les dans backend/.env.');
            if ($label === '.env.example') {
                $this->problem('   Attention : .env.example est envoyé sur GitHub. Videz ces valeurs dans .env.example avant le prochain commit (et créez un nouveau secret client si elles y ont déjà été poussées).');
            }
        }
    }

    private function checkConfig(): bool
    {
        if (app()->configurationIsCached()) {
            $this->problem('   La configuration est en cache (bootstrap/cache/config.php) : les changements du .env sont ignorés. Lancez php artisan config:clear.');
        }

        $google = config('myged.backup.google', []);
        $all = true;
        foreach (self::KEYS as $name => $key) {
            $filled = filled($google[$key] ?? null);
            $all = $all && $filled;
            $this->line('   '.($filled ? '<fg=green>✔</>' : '<fg=red>✘</>')." {$name} ".($filled ? 'lue' : 'non lue (vide pour la plateforme)'));
            $inFile = $this->envValues[$name] ?? '';
            if ($inFile !== '' && (string) ($google[$key] ?? '') !== $inFile) {
                $this->warn("     La valeur lue n'est pas celle du .env : une variable d'environnement Windows {$name} passe avant le fichier (supprimez-la dans Paramètres système › Variables d'environnement), ou la configuration est en cache.");
            }
        }

        if (! $all) {
            $this->ok = false;
            $this->warn('   La page Sauvegardes affiche « Non relié » tant qu\'une de ces trois valeurs est vide pour la plateforme.');
            $this->warn('   Si le .env est correct : php artisan config:clear, puis redémarrez le serveur (php artisan serve, ou Apache dans WAMP/XAMPP).');

            return false;
        }

        if (! in_array('google', config('backup.backup.destination.disks', []), true)) {
            $this->problem('   Google Drive n\'est pas dans les destinations de config/backup.php (fichier modifié ?).');
        }

        return true;
    }

    private function checkConnection(): void
    {
        if (! class_exists(\Google\Client::class) || ! class_exists(\Google\Service\Drive::class)) {
            $this->problem('   Paquet Google absent : composer require jeffersongoncalves/flysystem-google-drive (dans backend/).');

            return;
        }

        $google = config('myged.backup.google');
        $client = new \Google\Client;
        $client->setClientId((string) $google['client_id']);
        $client->setClientSecret((string) $google['client_secret']);
        $client->addScope(\Google\Service\Drive::DRIVE);

        try {
            $token = $client->fetchAccessTokenWithRefreshToken((string) $google['refresh_token']);
            $error = $token['error'] ?? null;
            $detail = $token['error_description'] ?? null;
        } catch (Throwable $exception) {
            // Selon la version, Google renvoie l'erreur OAuth dans une exception
            preg_match('/"error"\s*:\s*"([a-z_]+)"/', $exception->getMessage(), $m);
            $error = $m[1] ?? null;
            $detail = null;
            if ($error === null) {
                $this->problem('   Google injoignable : '.self::shortGoogleError($exception->getMessage()));
                $this->warn('   Vérifiez la connexion Internet du serveur (pare-feu, proxy, antivirus).');

                return;
            }
        }

        if ($error !== null) {
            $this->problem('   Google refuse les identifiants : '.$error.($detail ? ' ('.$detail.')' : ''));
            $this->warn('   '.match ($error) {
                'invalid_client' => 'L\'ID client ou le code secret est faux, ou le client OAuth a été supprimé. Recopiez-les depuis Google Cloud › API et services › Identifiants.',
                'invalid_grant' => 'Le refresh token est expiré ou révoqué, ou il a été créé avec un autre client OAuth. Cause fréquente : écran de consentement en mode « Test » (jeton valable 7 jours). Passez-le « En production », puis refaites l\'étape OAuth Playground en cochant « Use your own OAuth credentials ».',
                'unauthorized_client' => 'Le refresh token n\'a pas été créé avec ce client OAuth : dans OAuth Playground, cochez « Use your own OAuth credentials » et collez cet ID et ce secret avant d\'autoriser.',
                default => 'Refaites les étapes 3 et 4 de la section 2 de docs/SAUVEGARDE.md.',
            });

            return;
        }
        $this->line('   <fg=green>✔</> Identifiants et refresh token acceptés par Google.');

        try {
            $about = (new \Google\Service\Drive($client))->about->get(['fields' => 'user(emailAddress),storageQuota(limit,usage)']);
            $quota = $about->getStorageQuota();
            $free = $quota && $quota->getLimit() ? ' — espace utilisé : '.self::gb((int) $quota->getUsage()).' sur '.self::gb((int) $quota->getLimit()) : '';
            $this->line('   <fg=green>✔</> Google Drive API activée. Compte : '.($about->getUser()?->getEmailAddress() ?? '?').$free.'.');
        } catch (Throwable $exception) {
            $message = $exception->getMessage();
            $this->problem('   Google Drive refuse l\'accès : '.self::shortGoogleError($message));
            if (str_contains($message, 'accessNotConfigured') || str_contains($message, 'has not been used') || str_contains($message, 'SERVICE_DISABLED')) {
                $this->warn('   Activez « Google Drive API » dans le même projet Google Cloud (API et services › Bibliothèque), attendez 2 à 3 minutes et relancez.');
            } elseif (str_contains($message, 'insufficient') || str_contains($message, 'ACCESS_TOKEN_SCOPE_INSUFFICIENT')) {
                $this->warn('   Le jeton n\'a pas le bon droit : dans OAuth Playground, utilisez exactement le scope https://www.googleapis.com/auth/drive puis créez un nouveau refresh token.');
            }

            return;
        }

        try {
            $name = (string) config('backup.backup.name');
            $exists = Storage::disk('google')->directoryExists($name);
            $this->line('   <fg=green>✔</> Accès au Drive par la plateforme : dossier « '.$name.' » '.($exists ? 'présent.' : 'pas encore créé (il le sera à la première sauvegarde).'));
        } catch (Throwable $exception) {
            $this->problem('   Le disque « google » ne répond pas : '.self::shortGoogleError($exception->getMessage()));
            if (filled(config('myged.backup.google.folder'))) {
                $this->warn('   GOOGLE_DRIVE_FOLDER est renseigné : vérifiez que ce dossier existe sur le Drive, ou videz cette variable.');
            }
        }
    }

    private function problem(string $message): void
    {
        $this->ok = false;
        $this->error($message);
    }

    /** Valeur telle que dotenv la lit : sans guillemets ni commentaire de fin. */
    private static function cleanValue(string $value): string
    {
        $value = trim($value);
        if ($value !== '' && ($value[0] === '"' || $value[0] === "'")) {
            $quote = $value[0];
            $end = strpos($value, $quote, 1);

            return $end === false ? substr($value, 1) : substr($value, 1, $end - 1);
        }

        return trim(preg_replace('/\s+#.*$/', '', $value) ?? $value);
    }

    /** Indice sur la forme attendue, sans rien révéler de la valeur. */
    private function shapeHint(string $name, string $value, string $raw): string
    {
        $problems = [];
        if ($value !== trim($value) || preg_match('/\s/', $value)) {
            $problems[] = 'contient des espaces';
        }
        if (preg_match('/^\s*"[^"]*$/', $raw) || preg_match("/^\\s*'[^']*$/", $raw)) {
            $problems[] = 'guillemet non fermé';
        }
        $expected = match ($name) {
            'GOOGLE_DRIVE_CLIENT_ID' => str_ends_with($value, '.apps.googleusercontent.com') ? null : 'devrait finir par .apps.googleusercontent.com',
            'GOOGLE_DRIVE_REFRESH_TOKEN' => str_starts_with($value, '1//') ? null : 'commence d\'habitude par 1// (avez-vous copié l\'access token ou le code d\'autorisation ?)',
            default => null,
        };
        if ($expected) {
            $problems[] = $expected;
        }
        if ($problems !== []) {
            $this->ok = false;
        }

        return $problems === [] ? '' : ' <fg=yellow>— '.implode(' ; ', $problems).'</>';
    }

    private static function shortGoogleError(string $message): string
    {
        $decoded = json_decode($message, true);
        if (is_array($decoded) && isset($decoded['error']['message'])) {
            return $decoded['error']['message'];
        }

        return mb_substr(preg_split('/\R/', $message)[0] ?? $message, 0, 300);
    }

    private static function gb(int $bytes): string
    {
        return str_replace('.', ',', (string) round($bytes / 1073741824, 1)).' Go';
    }
}
