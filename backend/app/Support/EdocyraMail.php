<?php

namespace App\Support;

use Illuminate\Notifications\Messages\MailMessage;

/**
 * MYGED — construit un e-mail au modèle E-docyra (resources/views/mail/edocyra.blade.php) :
 * logo, « Agadir, le 24 décembre 2026 », trait bleu, « Objet : … », texte, pied de page.
 *
 * Contenu possible : greeting, lines (paragraphes), code (code mis en valeur),
 * details (liste [libellé, valeur]), action (['label' => …, 'url' => …]), outro,
 * badge (['label' => …, 'tone' => success|warning|error|info]), preheader.
 */
class EdocyraMail
{
    public static function make(string $subject, string $title, array $content = []): MailMessage
    {
        return (new MailMessage)
            ->subject($subject)
            ->view(['mail.edocyra', 'mail.edocyra-text'], [
                ...$content,
                'title' => $title,
                'dateLine' => self::dateLine(),
                'website' => (string) config('myged.mail.website', 'www.e-docyra.com'),
            ]);
    }

    /** « Agadir, le 1er janvier 2027 » */
    public static function dateLine(): string
    {
        $now = now()->locale('fr');
        $day = $now->day === 1 ? '1er' : (string) $now->day;

        return config('myged.mail.city', 'Agadir').', le '.$day.' '.$now->translatedFormat('F Y');
    }
}
