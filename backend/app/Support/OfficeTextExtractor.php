<?php

namespace App\Support;

use ZipArchive;

/**
 * MYGED : extraction du texte des documents bureautiques, en PHP pur
 * (aucun logiciel à installer) :
 *  - Word .docx, Excel .xlsx, PowerPoint .pptx (et modèles / fichiers à macros) ;
 *  - OpenDocument .odt, .ods, .odp ;
 *  - anciens formats Office 97-2003 : .doc, .xls, .ppt ;
 *  - texte brut .txt, .csv.
 *
 * Le format est reconnu d'après le contenu du fichier (et non son nom).
 * Sert à la recherche plein texte : le résultat est enregistré dans
 * documents.content_text.
 */
class OfficeTextExtractor
{
    public const MAX_LENGTH = 2_000_000;

    /** Images lisibles par Tesseract, pour l'OCR des images intégrées */
    private const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'tif', 'tiff', 'bmp', 'gif', 'webp'];

    /** Le fichier est-il un document que cette classe sait lire ? */
    public function supports(string $path, ?string $mimeType, ?string $extension): bool
    {
        return $this->kind($path, $mimeType, $extension) !== null;
    }

    /**
     * @return array{text: ?string, images: list<array{name: string, data: string}>}|null
     *                                                                                      null si le format n'est pas pris en charge
     */
    public function extract(string $path, ?string $mimeType, ?string $extension, int $maxImages = 0): ?array
    {
        $kind = $this->kind($path, $mimeType, $extension);

        return match ($kind) {
            'zip' => $this->fromZip($path, $maxImages),
            'ole' => ['text' => $this->fromCompound($path), 'images' => []],
            'text' => ['text' => $this->fromPlainText($path), 'images' => []],
            default => null,
        };
    }

    private function kind(string $path, ?string $mimeType, ?string $extension): ?string
    {
        $head = (string) @file_get_contents($path, false, null, 0, 8);
        $extension = strtolower((string) $extension);
        $mimeType = strtolower((string) $mimeType);

        if (str_starts_with($head, "PK\x03\x04")) {
            return 'zip';
        }
        if ($head === "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1") {
            return 'ole';
        }
        if (in_array($extension, ['txt', 'csv', 'tsv', 'md'], true)
            || in_array($mimeType, ['text/plain', 'text/csv', 'text/tab-separated-values', 'application/csv'], true)) {
            return 'text';
        }

        return null;
    }

    // ---------------------------------------------------------------------
    // Office Open XML (docx, xlsx, pptx) et OpenDocument (odt, ods, odp)
    // ---------------------------------------------------------------------

    /** @return array{text: ?string, images: list<array{name: string, data: string}>}|null */
    private function fromZip(string $path, int $maxImages): ?array
    {
        if (! class_exists(ZipArchive::class)) {
            throw new \RuntimeException('PHP zip extension is not enabled.');
        }

        $zip = new ZipArchive;
        if ($zip->open($path, ZipArchive::RDONLY) !== true) {
            return null;
        }

        try {
            $names = [];
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $names[] = (string) $zip->getNameIndex($i);
            }
            $has = fn (string $name) => in_array($name, $names, true);

            if ($has('word/document.xml')) {
                $parts = $this->sortedParts($names, '#^word/(header|document|footnotes|endnotes|footer)\d*\.xml$#');
                // Ordre de lecture : en-têtes, corps, notes, pieds de page
                usort($parts, fn ($a, $b) => $this->wordPartRank($a) <=> $this->wordPartRank($b) ?: strnatcmp($a, $b));
                $text = $this->joinParts($zip, $parts, fn (string $xml) => $this->wordXmlText($xml));
                $mediaPrefix = 'word/media/';
            } elseif ($has('xl/workbook.xml')) {
                $text = $this->xlsxText($zip, $names);
                $mediaPrefix = 'xl/media/';
            } elseif ($has('ppt/presentation.xml')) {
                $parts = array_merge(
                    $this->sortedParts($names, '#^ppt/slides/slide\d+\.xml$#'),
                    $this->sortedParts($names, '#^ppt/notesSlides/notesSlide\d+\.xml$#'),
                );
                $text = $this->joinParts($zip, $parts, fn (string $xml) => $this->drawingXmlText($xml));
                $mediaPrefix = 'ppt/media/';
            } elseif ($has('content.xml')) {
                $text = $this->joinParts($zip, ['content.xml'], fn (string $xml) => $this->odfXmlText($xml));
                $mediaPrefix = 'Pictures/';
            } else {
                return null; // archive ZIP qui n'est pas un document bureautique
            }

            $images = [];
            if ($maxImages > 0) {
                foreach ($names as $name) {
                    if (count($images) >= $maxImages) {
                        break;
                    }
                    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
                    if (str_starts_with($name, $mediaPrefix) && in_array($ext, self::IMAGE_EXTENSIONS, true)) {
                        $stat = $zip->statName($name);
                        if ($stat && $stat['size'] > 2048 && $stat['size'] < 30 * 1024 * 1024) {
                            $images[] = ['name' => basename($name), 'data' => (string) $zip->getFromName($name)];
                        }
                    }
                }
            }

            return ['text' => $this->clean($text), 'images' => $images];
        } finally {
            $zip->close();
        }
    }

    private function wordPartRank(string $name): int
    {
        return match (true) {
            str_starts_with($name, 'word/header') => 0,
            $name === 'word/document.xml' => 1,
            str_starts_with($name, 'word/footnotes'), str_starts_with($name, 'word/endnotes') => 2,
            default => 3,
        };
    }

    /**
     * @param  list<string>  $names
     * @return list<string>
     */
    private function sortedParts(array $names, string $pattern): array
    {
        $parts = array_values(array_filter($names, fn ($name) => preg_match($pattern, $name) === 1));
        natsort($parts);

        return array_values($parts);
    }

    /** @param list<string> $parts */
    private function joinParts(ZipArchive $zip, array $parts, callable $toText): string
    {
        $out = [];
        $length = 0;
        foreach ($parts as $part) {
            $xml = $zip->getFromName($part);
            if ($xml === false || $xml === '') {
                continue;
            }
            $text = $toText($xml);
            $out[] = $text;
            $length += strlen($text);
            if ($length > self::MAX_LENGTH * 2) {
                break;
            }
        }

        return implode("\n", $out);
    }

    private function wordXmlText(string $xml): string
    {
        // Texte supprimé (suivi des modifications) et versions de secours des zones de texte : ignorés
        $xml = preg_replace(['#<w:del\b.*?</w:del>#s', '#<mc:Fallback\b.*?</mc:Fallback>#s'], '', $xml) ?? $xml;

        return $this->tokens($xml, '#<w:t(?:\s[^>]*)?>([^<]*)</w:t>|<w:tab\b[^>]*/>|<w:(?:br|cr)\b[^>]*/>|</w:p>|</w:tc>#');
    }

    private function drawingXmlText(string $xml): string
    {
        return $this->tokens($xml, '#<a:t(?:\s[^>]*)?>([^<]*)</a:t>|<a:tab\b[^>]*/>|<a:br\b[^>]*/>|</a:p>#');
    }

    /** Garde le texte des balises de texte ; tabulations, sauts et fins de paragraphe deviennent des séparateurs. */
    private function tokens(string $xml, string $pattern): string
    {
        if (! preg_match_all($pattern, $xml, $matches, PREG_SET_ORDER)) {
            return '';
        }
        $out = '';
        foreach ($matches as $match) {
            $token = $match[0];
            if (preg_match('#^<[wa]:t[\s>]#', $token)) {
                $out .= $match[1] ?? '';
            } elseif (str_contains($token, ':tab')) {
                $out .= "\t";
            } else {
                $out .= "\n";
            }
        }

        return html_entity_decode($out, ENT_QUOTES | ENT_XML1, 'UTF-8');
    }

    private function odfXmlText(string $xml): string
    {
        $xml = preg_replace_callback('#<text:s(?:\s+text:c="(\d+)")?\s*/>#', fn ($m) => str_repeat(' ', max(1, (int) ($m[1] ?? 1))), $xml) ?? $xml;
        $xml = preg_replace(['#<text:tab\b[^>]*/>#', '#<text:line-break\b[^>]*/>#', '#</text:(p|h)>#', '#</table:table-cell>#'], ["\t", "\n", "\n", "\t"], $xml) ?? $xml;

        return $this->stripXml($xml);
    }

    /** @param list<string> $names */
    private function xlsxText(ZipArchive $zip, array $names): string
    {
        $out = [];

        // Noms des feuilles
        $workbook = (string) $zip->getFromName('xl/workbook.xml');
        if (preg_match_all('#<sheet\b[^>]*\bname="([^"]*)"#', $workbook, $m)) {
            $out[] = implode("\t", array_map(fn ($n) => html_entity_decode($n, ENT_QUOTES | ENT_XML1, 'UTF-8'), $m[1]));
        }

        // Textes partagés (la plupart des cellules texte)
        $shared = $zip->getFromName('xl/sharedStrings.xml');
        if ($shared !== false && preg_match_all('#<si\b[^>]*>(.*?)</si>#s', $shared, $m)) {
            foreach ($m[1] as $si) {
                // Les annotations phonétiques (<rPh>) ne font pas partie du texte
                $si = preg_replace('#<rPh\b.*?</rPh>#s', '', $si) ?? $si;
                $out[] = $this->stripXml($si);
            }
        }

        // Cellules : textes saisis directement et valeurs numériques
        foreach ($this->sortedParts($names, '#^xl/worksheets/sheet\d+\.xml$#') as $sheet) {
            $xml = (string) $zip->getFromName($sheet);
            if (preg_match_all('#<c\b([^>]*)>(.*?)</c>#s', $xml, $cells, PREG_SET_ORDER)) {
                $values = [];
                foreach ($cells as $cell) {
                    if (preg_match('#\bt="inlineStr"#', $cell[1]) && preg_match('#<is>(.*?)</is>#s', $cell[2], $is)) {
                        $values[] = $this->stripXml($is[1]);
                    } elseif (! preg_match('#\bt="(s|b|e)"#', $cell[1]) && preg_match('#<v>([^<]*)</v>#', $cell[2], $v)) {
                        $values[] = $this->formatNumber($v[1]);
                    }
                }
                if ($values !== []) {
                    $out[] = implode("\t", $values);
                }
            }
        }

        return implode("\n", $out);
    }

    private function stripXml(string $xml): string
    {
        return html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1, 'UTF-8');
    }

    private function formatNumber(string $value): string
    {
        if (! is_numeric($value)) {
            return html_entity_decode($value, ENT_QUOTES | ENT_XML1, 'UTF-8');
        }
        $number = (float) $value;

        return floor($number) == $number && abs($number) < 1e15
            ? (string) (int) $number
            : rtrim(rtrim(number_format($number, 4, '.', ''), '0'), '.');
    }

    // ---------------------------------------------------------------------
    // Office 97-2003 (.doc, .xls, .ppt)
    // ---------------------------------------------------------------------

    private function fromCompound(string $path): ?string
    {
        $cfb = new CompoundFileReader($path);

        if ($cfb->hasStream('WordDocument')) {
            return $this->clean($this->docText($cfb));
        }
        if ($cfb->hasStream('Workbook')) {
            return $this->clean($this->xlsText((string) $cfb->stream('Workbook')));
        }
        if ($cfb->hasStream('PowerPoint Document')) {
            return $this->clean($this->pptText((string) $cfb->stream('PowerPoint Document')));
        }

        return null;
    }

    /** Word 97-2003 : texte reconstitué à partir de la table des morceaux (piece table). */
    private function docText(CompoundFileReader $cfb): string
    {
        $word = (string) $cfb->stream('WordDocument');
        // Word 97 et suivants uniquement (nFib >= 0x00C1)
        if (strlen($word) < 0x1AA || unpack('v', substr($word, 0, 2))[1] !== 0xA5EC
            || unpack('v', substr($word, 2, 2))[1] < 0x00C1) {
            return '';
        }
        $flags = unpack('v', substr($word, 0x0A, 2))[1];
        if ($flags & 0x0100) {
            return ''; // document chiffré (protégé par mot de passe)
        }
        $table = (string) $cfb->stream(($flags & 0x0200) ? '1Table' : '0Table');
        $fcClx = unpack('V', substr($word, 0x01A2, 4))[1];
        $lcbClx = unpack('V', substr($word, 0x01A6, 4))[1];
        if ($lcbClx === 0 || $fcClx + $lcbClx > strlen($table)) {
            return '';
        }
        $clx = substr($table, $fcClx, $lcbClx);

        // Clx = suite de Prc (0x01, à ignorer) puis un Pcdt (0x02)
        $pos = 0;
        while ($pos < strlen($clx) && ord($clx[$pos]) === 0x01) {
            $pos += 3 + unpack('v', substr($clx, $pos + 1, 2))[1];
        }
        if ($pos >= strlen($clx) || ord($clx[$pos]) !== 0x02) {
            return '';
        }
        $lcb = unpack('V', substr($clx, $pos + 1, 4))[1];
        $plc = substr($clx, $pos + 5, $lcb);
        $count = intdiv($lcb - 4, 12);

        $text = '';
        for ($i = 0; $i < $count; $i++) {
            $cpStart = unpack('V', substr($plc, $i * 4, 4))[1];
            $cpEnd = unpack('V', substr($plc, ($i + 1) * 4, 4))[1];
            $fcValue = unpack('V', substr($plc, ($count + 1) * 4 + $i * 8 + 2, 4))[1];
            $chars = max(0, $cpEnd - $cpStart);
            if ($fcValue & 0x40000000) { // texte 8 bits (Windows-1252)
                $offset = intdiv($fcValue & 0x3FFFFFFF, 2);
                $text .= mb_convert_encoding(substr($word, $offset, $chars), 'UTF-8', 'Windows-1252');
            } else { // texte UTF-16
                $text .= mb_convert_encoding(substr($word, $fcValue, $chars * 2), 'UTF-8', 'UTF-16LE');
            }
            if (strlen($text) > self::MAX_LENGTH * 2) {
                break;
            }
        }

        // Champs (\x13 code \x14 résultat \x15) : on garde le résultat affiché
        $text = preg_replace('/\x13[^\x13\x14\x15]*\x14/u', '', $text) ?? $text;
        $text = preg_replace('/\x13[^\x13\x14\x15]*\x15/u', '', $text) ?? $text;

        return strtr($text, ["\r" => "\n", "\x07" => "\t", "\x0B" => "\n", "\x0C" => "\n", "\x15" => '', "\x14" => '', "\x13" => '']);
    }

    /** PowerPoint 97-2003 : atomes de texte (TextCharsAtom, TextBytesAtom). */
    private function pptText(string $stream): string
    {
        $out = [];
        $pos = 0;
        $length = strlen($stream);
        while ($pos + 8 <= $length) {
            $header = unpack('vverInst/vtype/Vlen', substr($stream, $pos, 8));
            $pos += 8;
            if (($header['verInst'] & 0x0F) === 0x0F) {
                // Masque des diapositives (« Cliquez pour modifier le style du titre ») : ignoré
                if ($header['type'] === 0x03F8) {
                    $pos += $header['len'];
                }

                continue; // autre conteneur : on lit ses enfants
            }
            if ($header['type'] === 0x0FA0) {
                $out[] = mb_convert_encoding(substr($stream, $pos, $header['len']), 'UTF-8', 'UTF-16LE');
            } elseif ($header['type'] === 0x0FA8) {
                $out[] = mb_convert_encoding(substr($stream, $pos, $header['len']), 'UTF-8', 'Windows-1252');
            }
            $pos += $header['len'];
        }

        // Le même texte peut être enregistré plusieurs fois (aperçus, plan)
        $out = array_values(array_unique(array_map(fn ($t) => str_replace("\r", "\n", $t), $out)));

        return implode("\n", $out);
    }

    /** Excel 97-2003 (BIFF8) : noms des feuilles, textes (SST, LABEL) et nombres. */
    private function xlsText(string $stream): string
    {
        $records = [];
        $pos = 0;
        $length = strlen($stream);
        while ($pos + 4 <= $length) {
            ['type' => $type, 'len' => $len] = unpack('vtype/vlen', substr($stream, $pos, 4));
            $records[] = [$type, substr($stream, $pos + 4, $len)];
            $pos += 4 + $len;
        }

        $out = [];
        $count = count($records);
        for ($i = 0; $i < $count; $i++) {
            [$type, $data] = $records[$i];
            switch ($type) {
                case 0x0085: // BOUNDSHEET : nom de feuille
                    if (strlen($data) > 8) {
                        $out[] = $this->biffString(substr($data, 6), 1);
                    }
                    break;
                case 0x00FC: // SST + CONTINUE : table des textes partagés
                    $chunks = [$data];
                    while ($i + 1 < $count && $records[$i + 1][0] === 0x003C) {
                        $chunks[] = $records[++$i][1];
                    }
                    array_push($out, ...$this->sstStrings($chunks));
                    break;
                case 0x0204: // LABEL
                    if (strlen($data) > 8) {
                        $out[] = $this->biffString(substr($data, 6), 2);
                    }
                    break;
                case 0x0203: // NUMBER
                    if (strlen($data) >= 14) {
                        $out[] = $this->formatNumber((string) unpack('e', substr($data, 6, 8))[1]);
                    }
                    break;
                case 0x027E: // RK
                    if (strlen($data) >= 10) {
                        $out[] = $this->formatNumber((string) $this->rkValue(unpack('V', substr($data, 6, 4))[1]));
                    }
                    break;
                case 0x00BD: // MULRK
                    for ($p = 4; $p + 6 <= strlen($data) - 2; $p += 6) {
                        $out[] = $this->formatNumber((string) $this->rkValue(unpack('V', substr($data, $p + 2, 4))[1]));
                    }
                    break;
            }
            if (count($out) > 500_000) {
                break;
            }
        }

        return implode("\n", array_filter($out, fn ($v) => $v !== ''));
    }

    /** Chaîne BIFF8 (longueur sur 1 ou 2 octets, puis options, puis caractères). */
    private function biffString(string $data, int $lengthBytes): string
    {
        $chars = $lengthBytes === 1 ? ord($data[0]) : unpack('v', substr($data, 0, 2))[1];
        $flags = ord($data[$lengthBytes] ?? "\0");
        $offset = $lengthBytes + 1;
        if ($flags & 0x08) {
            $offset += 2;
        }
        if ($flags & 0x04) {
            $offset += 4;
        }

        return ($flags & 0x01)
            ? mb_convert_encoding(substr($data, $offset, $chars * 2), 'UTF-8', 'UTF-16LE')
            : mb_convert_encoding(substr($data, $offset, $chars), 'UTF-8', 'Windows-1252');
    }

    /**
     * Table SST répartie sur plusieurs enregistrements : un texte coupé par un
     * CONTINUE reprend avec un nouvel octet d'options (8 ou 16 bits).
     *
     * @param  list<string>  $chunks
     * @return list<string>
     */
    private function sstStrings(array $chunks): array
    {
        $chunk = 0;
        $pos = 8; // cstTotal + cstUnique
        $strings = [];

        $eof = function () use (&$chunk, $chunks): bool {
            return $chunk >= count($chunks);
        };
        $read = function (int $n) use (&$chunk, &$pos, $chunks): string {
            $out = '';
            while ($n > 0 && $chunk < count($chunks)) {
                $available = strlen($chunks[$chunk]) - $pos;
                if ($available <= 0) {
                    $chunk++;
                    $pos = 0;

                    continue;
                }
                $take = min($n, $available);
                $out .= substr($chunks[$chunk], $pos, $take);
                $pos += $take;
                $n -= $take;
            }

            return $out;
        };

        while (! $eof()) {
            if ($pos >= strlen($chunks[$chunk])) {
                $chunk++;
                $pos = 0;

                continue;
            }
            $header = $read(3);
            if (strlen($header) < 3) {
                break;
            }
            $chars = unpack('v', substr($header, 0, 2))[1];
            $flags = ord($header[2]);
            $runs = ($flags & 0x08) ? unpack('v', $read(2))[1] : 0;
            $ext = ($flags & 0x04) ? unpack('V', $read(4))[1] : 0;

            $text = '';
            $wide = (bool) ($flags & 0x01);
            while ($chars > 0 && ! $eof()) {
                $available = strlen($chunks[$chunk]) - $pos;
                if ($available <= 0) {
                    // Suite du texte dans le CONTINUE suivant, avec ses propres options
                    $chunk++;
                    $pos = 0;
                    if ($eof()) {
                        break;
                    }
                    $wide = (bool) (ord($chunks[$chunk][0]) & 0x01);
                    $pos = 1;

                    continue;
                }
                $take = min($chars, intdiv($available, $wide ? 2 : 1));
                if ($take === 0) {
                    $pos = strlen($chunks[$chunk]);

                    continue;
                }
                $bytes = substr($chunks[$chunk], $pos, $take * ($wide ? 2 : 1));
                $text .= $wide
                    ? mb_convert_encoding($bytes, 'UTF-8', 'UTF-16LE')
                    : mb_convert_encoding($bytes, 'UTF-8', 'Windows-1252');
                $pos += strlen($bytes);
                $chars -= $take;
            }
            $read($runs * 4 + $ext);
            $strings[] = $text;
        }

        return $strings;
    }

    /** Valeur RK d'Excel : entier sur 30 bits ou début d'un double, éventuellement divisé par 100. */
    private function rkValue(int $rk): float
    {
        if ($rk & 0x02) {
            $int = $rk >> 2;
            if ($int & 0x20000000) {
                $int -= 0x40000000;
            }
            $value = (float) $int;
        } else {
            $value = unpack('e', pack('V2', 0, $rk & 0xFFFFFFFC))[1];
        }

        return ($rk & 0x01) ? $value / 100 : $value;
    }

    // ---------------------------------------------------------------------
    // Texte brut
    // ---------------------------------------------------------------------

    private function fromPlainText(string $path): ?string
    {
        $raw = (string) file_get_contents($path, false, null, 0, self::MAX_LENGTH * 2);

        if (str_starts_with($raw, "\xFF\xFE")) {
            $raw = mb_convert_encoding(substr($raw, 2), 'UTF-8', 'UTF-16LE');
        } elseif (str_starts_with($raw, "\xFE\xFF")) {
            $raw = mb_convert_encoding(substr($raw, 2), 'UTF-8', 'UTF-16BE');
        } elseif (str_starts_with($raw, "\xEF\xBB\xBF")) {
            $raw = substr($raw, 3);
        } elseif (! mb_check_encoding($raw, 'UTF-8')) {
            $raw = mb_convert_encoding($raw, 'UTF-8', 'Windows-1252');
        }

        return $this->clean($raw);
    }

    private function clean(?string $text): ?string
    {
        if ($text === null) {
            return null;
        }
        $text = mb_scrub($text, 'UTF-8');
        // Caractères de contrôle restants (hors tabulation et retour à la ligne)
        $text = preg_replace('/[\x00-\x08\x0E-\x1F\x7F]/u', ' ', $text) ?? $text;
        $text = trim(preg_replace('/\s+/u', ' ', $text) ?? '');

        return $text !== '' ? mb_substr($text, 0, self::MAX_LENGTH) : null;
    }
}
