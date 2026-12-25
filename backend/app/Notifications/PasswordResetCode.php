<?php

namespace App\Notifications;

use App\Support\EdocyraMail;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** MYGED : e-mail contenant le code de réinitialisation du mot de passe. */
class PasswordResetCode extends Notification
{
    use Queueable;

    public function __construct(public readonly string $code, public readonly int $expiresMinutes) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return EdocyraMail::make('E-docyra — code de réinitialisation du mot de passe', 'réinitialisation du mot de passe', [
            'preheader' => 'Votre code de réinitialisation E-docyra : '.$this->code,
            'greeting' => 'Bonjour '.$notifiable->name.',',
            'lines' => [
                'Vous avez demandé à réinitialiser le mot de passe de votre compte E-docyra. Saisissez ce code sur la page « Mot de passe oublié » :',
            ],
            'code' => $this->code,
            'outro' => [
                'Ce code est valable '.$this->expiresMinutes.' minutes et ne peut servir qu\'une fois.',
                'Si vous n\'êtes pas à l\'origine de cette demande, ignorez ce message : votre mot de passe reste inchangé.',
            ],
        ]);
    }
}
