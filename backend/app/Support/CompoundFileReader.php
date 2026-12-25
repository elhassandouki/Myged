<?php

namespace App\Support;

use RuntimeException;

/**
 * MYGED : lecture minimale d'un fichier « Compound File Binary » (OLE2),
 * le conteneur des anciens formats Office (.doc, .xls, .ppt).
 * Sert uniquement à lire un flux par son nom (ex. « WordDocument »).
 */
class CompoundFileReader
{
    private const SIGNATURE = "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1";

    private const END_OF_CHAIN = 0xFFFFFFFE;

    private const FREE_SECTOR = 0xFFFFFFFF;

    private string $data;

    private int $sectorSize;

    private int $miniSectorSize;

    private int $miniCutoff;

    /** @var list<int> */
    private array $fat = [];

    /** @var list<int> */
    private array $miniFat = [];

    private string $miniStream = '';

    /** @var array<string, array{start: int, size: int}> nom en minuscules => flux */
    private array $streams = [];

    public static function isCompoundFile(string $path): bool
    {
        $handle = @fopen($path, 'rb');
        if ($handle === false) {
            return false;
        }
        $head = fread($handle, 8);
        fclose($handle);

        return $head === self::SIGNATURE;
    }

    public function __construct(string $path, int $maxBytes = 200 * 1024 * 1024)
    {
        if (filesize($path) > $maxBytes) {
            throw new RuntimeException('Compound file too large.');
        }
        $this->data = (string) file_get_contents($path);
        if (strlen($this->data) < 512 || substr($this->data, 0, 8) !== self::SIGNATURE) {
            throw new RuntimeException('Not a compound file.');
        }

        $this->sectorSize = 1 << $this->u16(0x1E);
        $this->miniSectorSize = 1 << $this->u16(0x20);
        $this->miniCutoff = $this->u32(0x38);
        if ($this->sectorSize < 128 || $this->sectorSize > 65536) {
            throw new RuntimeException('Invalid sector size.');
        }

        $this->readFat();
        $this->readDirectory();
    }

    public function hasStream(string $name): bool
    {
        return isset($this->streams[strtolower($name)]);
    }

    public function stream(string $name): ?string
    {
        $entry = $this->streams[strtolower($name)] ?? null;
        if ($entry === null) {
            return null;
        }

        return $entry['size'] < $this->miniCutoff
            ? $this->readMiniChain($entry['start'], $entry['size'])
            : $this->readChain($entry['start'], $entry['size']);
    }

    private function readFat(): void
    {
        // Secteurs de la FAT : 109 premiers dans l'en-tête, la suite dans la DIFAT
        $fatSectors = [];
        for ($i = 0; $i < 109; $i++) {
            $sector = $this->u32(0x4C + $i * 4);
            if ($sector < self::END_OF_CHAIN) {
                $fatSectors[] = $sector;
            }
        }
        $difat = $this->u32(0x44);
        $perSector = intdiv($this->sectorSize, 4) - 1;
        $guard = 0;
        while ($difat < self::END_OF_CHAIN && $guard++ < 10000) {
            $offset = $this->sectorOffset($difat);
            for ($i = 0; $i < $perSector; $i++) {
                $sector = $this->u32($offset + $i * 4);
                if ($sector < self::END_OF_CHAIN) {
                    $fatSectors[] = $sector;
                }
            }
            $difat = $this->u32($offset + $perSector * 4);
        }

        foreach ($fatSectors as $sector) {
            $offset = $this->sectorOffset($sector);
            $values = unpack('V*', substr($this->data, $offset, $this->sectorSize)) ?: [];
            foreach ($values as $value) {
                $this->fat[] = $value;
            }
        }
    }

    private function readDirectory(): void
    {
        $directory = $this->readChain($this->u32(0x30));
        $rootStart = null;
        $rootSize = 0;

        for ($offset = 0; $offset + 128 <= strlen($directory); $offset += 128) {
            $nameLength = unpack('v', substr($directory, $offset + 0x40, 2))[1];
            $type = ord($directory[$offset + 0x42]);
            if ($nameLength < 2 || $type === 0) {
                continue;
            }
            $name = mb_convert_encoding(substr($directory, $offset, $nameLength - 2), 'UTF-8', 'UTF-16LE');
            $start = unpack('V', substr($directory, $offset + 0x74, 4))[1];
            $size = unpack('V', substr($directory, $offset + 0x78, 4))[1];

            if ($type === 5) { // racine : porte le « mini flux »
                $rootStart = $start;
                $rootSize = $size;
            } elseif ($type === 2) {
                $this->streams[strtolower($name)] = ['start' => $start, 'size' => $size];
            }
        }

        if ($rootStart !== null && $rootStart < self::END_OF_CHAIN) {
            $this->miniStream = $this->readChain($rootStart, $rootSize);
        }
        $miniFatStart = $this->u32(0x3C);
        if ($miniFatStart < self::END_OF_CHAIN) {
            $values = unpack('V*', $this->readChain($miniFatStart)) ?: [];
            $this->miniFat = array_values($values);
        }
    }

    private function readChain(int $start, ?int $size = null): string
    {
        $out = '';
        $sector = $start;
        $guard = 0;
        $limit = count($this->fat) + 1;
        while ($sector < self::END_OF_CHAIN && $sector !== self::FREE_SECTOR && $guard++ < $limit) {
            $out .= substr($this->data, $this->sectorOffset($sector), $this->sectorSize);
            if ($size !== null && strlen($out) >= $size) {
                break;
            }
            $sector = $this->fat[$sector] ?? self::END_OF_CHAIN;
        }

        return $size === null ? $out : substr($out, 0, $size);
    }

    private function readMiniChain(int $start, int $size): string
    {
        $out = '';
        $sector = $start;
        $guard = 0;
        $limit = count($this->miniFat) + 1;
        while ($sector < self::END_OF_CHAIN && $guard++ < $limit && strlen($out) < $size) {
            $out .= substr($this->miniStream, $sector * $this->miniSectorSize, $this->miniSectorSize);
            $sector = $this->miniFat[$sector] ?? self::END_OF_CHAIN;
        }

        return substr($out, 0, $size);
    }

    private function sectorOffset(int $sector): int
    {
        return ($sector + 1) * $this->sectorSize;
    }

    private function u16(int $offset): int
    {
        return unpack('v', substr($this->data, $offset, 2))[1];
    }

    private function u32(int $offset): int
    {
        return unpack('V', substr($this->data, $offset, 4))[1];
    }
}
