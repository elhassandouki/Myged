<?php

namespace App\Support;

use Illuminate\Support\Facades\Log;
use Symfony\Component\Process\Process;
use Throwable;

/**
 * Texte des fichiers déposés, pour la recherche plein texte (documents.content_text) :
 *  - images : OCR Tesseract ;
 *  - PDF : couche texte (pdftotext), sinon OCR des pages ;
 *  - MYGED : Word, Excel, PowerPoint, OpenDocument (récents et 97-2003), texte brut :
 *    lecture directe en PHP (OfficeTextExtractor). Si un document bureautique ne
 *    contient presque pas de texte (ex. scan collé dans Word), ses images sont
 *    passées à l'OCR.
 */
class ImageTextExtractor
{
    /** En dessous de ce nombre de caractères, les images intégrées sont lues par OCR */
    private const OFFICE_OCR_THRESHOLD = 200;

    public function extract(?string $path, ?string $mimeType, ?string $extension = null): ?string
    {
        if (! $path) {
            return null;
        }

        $mimeType = strtolower((string) $mimeType);

        try {
            if (str_starts_with($mimeType, 'image/')) {
                return $this->recognizeImage($path);
            }

            if ($mimeType === 'application/pdf') {
                return $this->extractPdf($path);
            }

            $office = app(OfficeTextExtractor::class);
            if ($office->supports($path, $mimeType, $extension)) {
                return $this->extractOffice($office, $path, $mimeType, $extension);
            }
        } catch (Throwable $exception) {
            Log::warning('OCR extraction failed.', [
                'mime_type' => $mimeType,
                'error' => mb_substr($exception->getMessage(), 0, 300),
            ]);
        }

        return null;
    }

    private function extractOffice(OfficeTextExtractor $office, string $path, string $mimeType, ?string $extension): ?string
    {
        $maxImages = max(0, (int) config('myged.ocr.max_office_images', 10));
        $result = $office->extract($path, $mimeType, $extension, $maxImages);
        if ($result === null) {
            return null;
        }

        $text = $result['text'];
        if (mb_strlen((string) $text) >= self::OFFICE_OCR_THRESHOLD || $result['images'] === []) {
            return $text;
        }

        // Peu ou pas de texte : on lit les images intégrées (scans, captures)
        $recognized = $text !== null ? [$text] : [];
        foreach ($result['images'] as $image) {
            $temporary = tempnam(sys_get_temp_dir(), 'myged-ocr-');
            if ($temporary === false) {
                break;
            }
            $imagePath = $temporary.'.'.strtolower(pathinfo($image['name'], PATHINFO_EXTENSION));
            try {
                file_put_contents($imagePath, $image['data']);
                $imageText = $this->recognizeImage($imagePath);
                if ($imageText !== null) {
                    $recognized[] = $imageText;
                }
            } finally {
                @unlink($imagePath);
                @unlink($temporary);
            }
        }

        return $recognized === [] ? null : mb_substr(implode("\n\n", $recognized), 0, 2_000_000);
    }

    private function extractPdf(string $path): ?string
    {
        // Searchable PDFs already contain a text layer; keep its original text when available.
        $text = $this->run([
            (string) config('myged.ocr.pdftotext_binary', 'pdftotext'),
            '-enc', 'UTF-8', '-layout', $path, '-',
        ], 60);
        if ($text !== null && trim($text) !== '') {
            return $this->cleanText($text);
        }

        // Scanned PDFs need to be rendered to images before Tesseract can read them.
        $prefix = tempnam(sys_get_temp_dir(), 'myged-ocr-');
        if ($prefix === false) {
            return null;
        }
        unlink($prefix);

        try {
            $rendered = $this->run([
                (string) config('myged.ocr.pdftoppm_binary', 'pdftoppm'),
                '-f', '1',
                '-l', (string) config('myged.ocr.max_pdf_pages', 10),
                '-r', '180',
                '-png',
                $path,
                $prefix,
            ], 180);
            if ($rendered === null) {
                return null;
            }

            $pages = glob($prefix.'-*.png') ?: [];
            natsort($pages);
            $recognized = [];
            foreach ($pages as $page) {
                $pageText = $this->recognizeImage($page);
                if ($pageText !== null) {
                    $recognized[] = $pageText;
                }
            }

            return $recognized === [] ? null : mb_substr(implode("\n\n", $recognized), 0, 2_000_000);
        } finally {
            foreach (glob($prefix.'-*') ?: [] as $temporaryFile) {
                if (is_file($temporaryFile)) {
                    unlink($temporaryFile);
                }
            }
        }
    }

    private function recognizeImage(string $path): ?string
    {
        $command = [
            (string) config('myged.ocr.binary', 'tesseract'),
            $path,
            'stdout',
            '-l', (string) config('myged.ocr.language', 'eng+fra+ara'),
            '--psm', '3',
        ];
        $dataPath = config('myged.ocr.data_path');
        if (filled($dataPath)) {
            array_push($command, '--tessdata-dir', (string) $dataPath);
        }

        $text = $this->run($command, (int) config('myged.ocr.timeout', 90));

        return $text === null ? null : $this->cleanText($text);
    }

    /** @param list<string> $command */
    private function run(array $command, int $timeout): ?string
    {
        try {
            $process = new Process($command);
            $process->setTimeout($timeout);
            $process->run();

            if (! $process->isSuccessful()) {
                Log::warning('OCR helper command failed.', [
                    'command' => basename($command[0]),
                    'exit_code' => $process->getExitCode(),
                    'error' => mb_substr(trim($process->getErrorOutput()), 0, 500),
                ]);

                return null;
            }

            return $process->getOutput();
        } catch (Throwable $exception) {
            Log::notice('OCR helper command is unavailable.', [
                'command' => basename($command[0]),
                'error' => mb_substr($exception->getMessage(), 0, 300),
            ]);

            return null;
        }
    }

    private function cleanText(string $text): ?string
    {
        $text = trim(preg_replace('/\s+/u', ' ', $text) ?? '');

        return $text !== '' ? mb_substr($text, 0, 2_000_000) : null;
    }
}
