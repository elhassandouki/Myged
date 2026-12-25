<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use App\Notifications\PasswordResetCode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * MYGED : mot de passe oublié en trois étapes, sans connexion.
 *
 *  1. POST /api/password/forgot  { email }              → code envoyé par e-mail
 *  2. POST /api/password/verify  { email, code }         → code vérifié
 *  3. POST /api/password/reset   { email, code, password, password_confirmation }
 *
 * Le code est tiré au hasard à chaque demande : 5 chiffres (00000 à 99999),
 * envoyé par e-mail, gardé haché dans la table Laravel « password_reset_tokens »,
 * valable myged.password_reset.expires_minutes et 5 essais au plus. Une nouvelle
 * demande remplace l'ancien code. La réponse de l'étape 1 ne dit jamais si
 * l'adresse existe.
 */
class PasswordResetController extends Controller
{
    private const MAX_ATTEMPTS = 5;

    /** Nombre de chiffres du code envoyé par e-mail. */
    private const CODE_LENGTH = 5;

    public function forgot(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email', 'max:191']]);
        $email = mb_strtolower(trim($data['email']));

        $user = User::where('email', $email)->first();
        if ($user && $user->is_active) {
            // random_int : générateur cryptographiquement sûr
            $code = str_pad((string) random_int(0, 10 ** self::CODE_LENGTH - 1), self::CODE_LENGTH, '0', STR_PAD_LEFT);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                ['token' => Hash::make($code), 'created_at' => now()],
            );
            RateLimiter::clear($this->attemptsKey($user->email));

            try {
                $user->notify(new PasswordResetCode($code, $this->expiresMinutes()));
            } catch (Throwable $exception) {
                // Un e-mail non parti (MAIL_* mal réglé…) ne doit pas révéler si l'adresse existe
                Log::warning('Code de réinitialisation non envoyé par e-mail.', ['error' => mb_substr($exception->getMessage(), 0, 300)]);
            }

            $this->log('auth.password_reset_requested', $user);
        }

        return response()->json([
            'message' => 'Si cette adresse correspond à un compte actif, un code de réinitialisation vient d\'être envoyé.',
            'expires_minutes' => $this->expiresMinutes(),
            'code_length' => self::CODE_LENGTH,
        ]);
    }

    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:191'],
            'code' => ['required', 'string', 'regex:/^\s*\d{'.self::CODE_LENGTH.'}\s*$/'],
        ], ['code.regex' => $this->codeFormatMessage()]);
        $this->checkCode($data['email'], $data['code']);

        return response()->json(['valid' => true]);
    }

    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:191'],
            'code' => ['required', 'string', 'regex:/^\s*\d{'.self::CODE_LENGTH.'}\s*$/'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'code.regex' => $this->codeFormatMessage(),
            'password.min' => 'Le mot de passe doit contenir au moins 8 caractères.',
            'password.confirmed' => 'Les deux mots de passe ne sont pas identiques.',
        ]);
        $user = $this->checkCode($data['email'], $data['code']);

        $user->forceFill(['password' => $data['password']])->save();
        DB::table('password_reset_tokens')->where('email', $user->email)->delete();
        RateLimiter::clear($this->attemptsKey($user->email));
        if (config('session.driver') === 'database') {
            DB::table(config('session.table', 'sessions'))->where('user_id', $user->id)->delete();
        }
        $this->log('auth.password_reset', $user);

        return response()->json(['message' => 'Votre mot de passe a été modifié. Vous pouvez vous connecter.']);
    }

    /** Vérifie le code (expiration, nombre d'essais) et renvoie l'utilisateur. */
    private function checkCode(string $email, string $code): User
    {
        $email = mb_strtolower(trim($email));
        $key = $this->attemptsKey($email);
        $invalid = fn (string $message) => ValidationException::withMessages(['code' => $message]);

        if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
            throw $invalid('Trop d\'essais. Demandez un nouveau code.');
        }

        $row = DB::table('password_reset_tokens')->where('email', $email)->first();
        $user = User::where('email', $email)->where('is_active', true)->first();
        $expired = $row && now()->diffInMinutes($row->created_at, true) > $this->expiresMinutes();

        if (! $row || ! $user || $expired || ! Hash::check(trim($code), $row->token)) {
            RateLimiter::hit($key, 15 * 60);

            throw $invalid($expired ? 'Ce code a expiré. Demandez un nouveau code.' : 'Code incorrect.');
        }

        return $user;
    }

    private function codeFormatMessage(): string
    {
        return 'Le code contient '.self::CODE_LENGTH.' chiffres.';
    }

    private function expiresMinutes(): int
    {
        return max(1, (int) config('myged.password_reset.expires_minutes', 15));
    }

    private function attemptsKey(string $email): string
    {
        return 'password-reset:'.mb_strtolower($email);
    }

    private function log(string $action, User $user): void
    {
        ActivityLog::record($action, $user, $user->email)->forceFill(['user_id' => $user->id])->save();
    }
}
