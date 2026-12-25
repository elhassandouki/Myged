<?php

namespace App\Console\Commands;

use App\Models\Document;
use App\Support\ImageTextExtractor;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Relit le texte des documents déjà déposés (version courante) pour la
 * recherche plein texte : utile pour les fichiers Word, Excel, PowerPoint…
 * déposés avant la prise en charge de ces formats.
 *
 *   php artisan myged:index-text            documents sans texte indexé
 *   php artisan myged:index-text --all      tous les documents
 *   php artisan myged:index-text --id=12    un seul document
 */
class IndexDocumentText extends Command
{
    protected $signature = 'myged:index-text
        {--all : Relire aussi les documents qui ont déjà un texte indexé}
        {--id=* : Seulement ces documents (identifiants)}';

    protected $description = 'Extrait le texte des documents existants (Word, Excel, PowerPoint, PDF, images…) pour la recherche';

    public function handle(ImageTextExtractor $extractor): int
    {
        $query = Document::withTrashed()->with('latestVersion')->orderBy('id');
        if ($ids = array_filter((array) $this->option('id'))) {
            $query->whereIn('id', $ids);
        } elseif (! $this->option('all')) {
            $query->where(fn ($q) => $q->whereNull('content_text')->orWhere('content_text', ''));
        }

        $total = (clone $query)->count();
        if ($total === 0) {
            $this->info('Aucun document à traiter.');

            return self::SUCCESS;
        }

        $indexed = 0;
        $empty = 0;
        $missing = 0;
        $bar = $this->output->createProgressBar($total);
        $disk = Storage::disk('local');

        $query->chunkById(50, function ($documents) use ($extractor, $disk, $bar, &$indexed, &$empty, &$missing) {
            foreach ($documents as $document) {
                $bar->advance();
                $version = $document->latestVersion;
                if (! $version || ! $disk->exists($version->file_path)) {
                    $missing++;

                    continue;
                }

                $text = $extractor->extract($disk->path($version->file_path), $version->mime_type, $version->extension);
                // Sans toucher à la date « Modifié le » du document
                $document->timestamps = false;
                $document->forceFill(['content_text' => $text])->saveQuietly();
                $text === null ? $empty++ : $indexed++;
            }
        });

        $bar->finish();
        $this->newLine(2);
        $this->info("Texte indexé : {$indexed} document(s).");
        if ($empty > 0) {
            $this->line("Sans texte lisible : {$empty} (fichier vide, protégé, ou OCR non installé pour les images/PDF scannés).");
        }
        if ($missing > 0) {
            $this->warn("Fichier introuvable : {$missing} document(s).");
        }

        return self::SUCCESS;
    }
}
