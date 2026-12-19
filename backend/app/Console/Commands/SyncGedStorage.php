<?php

namespace App\Console\Commands;

use App\Models\Document;
use App\Models\Folder;
use App\Support\FolderStorage;
use Illuminate\Console\Command;

/**
 * MYGED — aligne storage/app/private/GED sur les dossiers de la base :
 * crée les répertoires manquants et range les fichiers déjà déposés
 * (anciens chemins documents/AAAA/MM/…) dans le répertoire de leur dossier.
 * Sans risque à relancer : un fichier déjà bien rangé n'est pas touché.
 */
class SyncGedStorage extends Command
{
    protected $signature = 'ged:storage-sync';

    protected $description = 'Crée les dossiers de la GED dans storage et y range les fichiers existants';

    public function handle(): int
    {
        FolderStorage::ensure(null);
        Folder::query()->orderBy('path')->each(fn (Folder $folder) => FolderStorage::ensure($folder));

        $moved = 0;
        Document::withTrashed()->with('folder')->each(function (Document $document) use (&$moved) {
            $moved += FolderStorage::relocateDocument($document);
        });

        $this->info(sprintf('%d dossiers vérifiés, %d fichiers rangés.', Folder::count(), $moved));
        $this->line('Racine : '.storage_path('app/private/'.FolderStorage::ROOT));

        return self::SUCCESS;
    }
}
