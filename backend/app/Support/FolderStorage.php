<?php

namespace App\Support;

use App\Models\Document;
use App\Models\DocumentVersion;
use App\Models\Folder;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;

/**
 * MYGED — les dossiers de la plateforme existent aussi sur le disque.
 *
 *   storage/app/private/GED/<Dossier>/<Sous-dossier>/<REF> - v<n> - <nom du fichier>
 *
 * Créer, renommer ou déplacer un dossier fait la même chose dans storage ; un
 * document changé de dossier y déplace ses fichiers. Les documents sans dossier
 * vont dans « GED/_Sans dossier ». Le disque « local » reste privé (aucune URL).
 */
class FolderStorage
{
    public const ROOT = 'GED';

    public const NO_FOLDER = '_Sans dossier';

    /** Chemin (relatif au disque local) du répertoire d'un dossier. */
    public static function dirFor(?Folder $folder): string
    {
        if (! $folder) {
            return self::ROOT.'/'.self::NO_FOLDER;
        }

        return self::dirForAttributes($folder->parent_id, $folder->name, $folder->id);
    }

    /** Même calcul à partir d'un parent et d'un nom (utile avant un renommage). */
    public static function dirForAttributes(?int $parentId, ?string $name, ?int $id = null, int $depth = 0): string
    {
        $parent = $parentId && $depth < 50 ? Folder::withTrashed()->find($parentId) : null;
        $base = $parent
            ? self::dirForAttributes($parent->parent_id, $parent->name, $parent->id, $depth + 1)
            : self::ROOT;

        return $base.'/'.self::segment((string) $name, $id);
    }

    /** Nom utilisable sous Windows, Linux et macOS. */
    public static function segment(string $name, ?int $id = null): string
    {
        $clean = preg_replace('/[\\\\\/:*?"<>|\x00-\x1F]+/u', '-', $name);
        $clean = trim(preg_replace('/\s+/u', ' ', (string) $clean), " .-");
        $clean = mb_substr($clean, 0, 80);

        return $clean !== '' ? $clean : 'dossier-'.($id ?? 'sans-nom');
    }

    /** Nom du fichier d'une version : « DOC-2026-000001 - v2 - calendrier.pdf ». */
    public static function fileName(Document $document, int $versionNumber, string $originalName): string
    {
        $extension = pathinfo($originalName, PATHINFO_EXTENSION);
        $stem = self::segment(pathinfo($originalName, PATHINFO_FILENAME)) ?: 'fichier';
        $stem = mb_substr($stem, 0, 100);

        return sprintf('%s - v%d - %s%s', $document->reference, $versionNumber, $stem, $extension !== '' ? '.'.strtolower($extension) : '');
    }

    public static function ensure(?Folder $folder): string
    {
        $dir = self::dirFor($folder);
        Storage::disk('local')->makeDirectory($dir);

        return $dir;
    }

    /**
     * Dossier renommé ou déplacé : le répertoire suit, et les chemins enregistrés
     * des versions qu'il contient (y compris dans les sous-dossiers) sont mis à jour.
     */
    public static function moveDirectory(string $from, string $to): void
    {
        if ($from === $to) {
            return;
        }

        $disk = Storage::disk('local');
        if (! $disk->exists($from)) {
            $disk->makeDirectory($to);

            return;
        }

        if ($disk->exists($to)) {
            // Le répertoire cible existe déjà (même nom) : on y fusionne le contenu.
            foreach ($disk->allFiles($from) as $file) {
                $target = $to.substr($file, strlen($from));
                if (! $disk->exists($target)) {
                    $disk->move($file, $target);
                }
            }
            File::deleteDirectory($disk->path($from));
        } else {
            File::ensureDirectoryExists(dirname($disk->path($to)));
            File::moveDirectory($disk->path($from), $disk->path($to));
        }

        DocumentVersion::query()
            ->where('file_path', 'like', $from.'/%')
            ->each(function (DocumentVersion $version) use ($from, $to) {
                $version->forceFill(['file_path' => $to.substr($version->file_path, strlen($from))])->saveQuietly();
            });
    }

    /** Range les fichiers d'un document dans le répertoire de son dossier. */
    public static function relocateDocument(Document $document): int
    {
        // Dossier éventuellement à la corbeille : ses fichiers restent dans son répertoire
        $folder = $document->folder_id ? Folder::withTrashed()->find($document->folder_id) : null;
        $dir = self::ensure($folder);
        $disk = Storage::disk('local');
        $moved = 0;

        foreach ($document->versions()->get() as $version) {
            $target = $dir.'/'.self::fileName($document, $version->version_number, $version->original_name);
            if ($version->file_path === $target || ! $disk->exists($version->file_path)) {
                continue;
            }
            if ($disk->exists($target)) {
                $disk->delete($target);
            }
            $disk->move($version->file_path, $target);
            $version->forceFill(['file_path' => $target])->saveQuietly();
            $moved++;
        }

        return $moved;
    }
}
