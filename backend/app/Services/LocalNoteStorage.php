<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class LocalNoteStorage implements NoteStorage
{
    private const PATH_PATTERN = '#^notes/\d{4}/[A-Za-z0-9]+\.pdf$#';

    public function store(UploadedFile $file): array
    {
        $source = $file->getRealPath();

        if ($source === false || ! is_readable($source)) {
            throw new RuntimeException('The uploaded file is not readable.');
        }

        $year = now()->format('Y');
        $path = 'notes/'.$year.'/'.Str::random(48).'.pdf';
        $disk = Storage::disk('local');

        $stream = fopen($source, 'rb');

        if ($stream === false) {
            throw new RuntimeException('The uploaded file is not readable.');
        }

        try {
            $stored = $disk->writeStream($path, $stream);
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
        }

        if (! $stored) {
            throw new RuntimeException('The note could not be stored.');
        }

        $size = filesize($source);
        $sha256 = hash_file('sha256', $source);

        if ($size === false || $sha256 === false) {
            $disk->delete($path);

            throw new RuntimeException('The uploaded file could not be hashed.');
        }

        return [
            'path' => $path,
            'size' => $size,
            'sha256' => $sha256,
        ];
    }

    public function read(string $path): string
    {
        $this->assertPath($path);

        $bytes = Storage::disk('local')->get($path);

        if ($bytes === null) {
            throw new RuntimeException('The note file could not be read.');
        }

        return $bytes;
    }

    public function stream(string $path)
    {
        $this->assertPath($path);

        $stream = Storage::disk('local')->readStream($path);

        if ($stream === false) {
            throw new RuntimeException('The note file could not be read.');
        }

        return $stream;
    }

    public function delete(string $path): void
    {
        if (! preg_match(self::PATH_PATTERN, $path)) {
            return;
        }

        Storage::disk('local')->delete($path);
    }

    private function assertPath(string $path): void
    {
        if (! preg_match(self::PATH_PATTERN, $path)) {
            throw new RuntimeException('The note path is invalid.');
        }
    }
}
