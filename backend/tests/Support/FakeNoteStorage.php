<?php

namespace Tests\Support;

use App\Services\NoteStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

class FakeNoteStorage implements NoteStorage
{
    /**
     * @var array<int, string>
     */
    public array $uploads = [];

    /**
     * @var array<int, string>
     */
    public array $deletions = [];

    /**
     * @var array<string, string>
     */
    public array $files = [];

    public bool $failUploads = false;

    public bool $failDeletes = false;

    public bool $failReads = false;

    public function store(UploadedFile $file): array
    {
        if ($this->failUploads) {
            throw new RuntimeException('Forced upload failure.');
        }

        $path = $file->getRealPath();

        if ($path === false) {
            throw new RuntimeException('Forced upload failure.');
        }

        $bytes = file_get_contents($path);

        if ($bytes === false) {
            throw new RuntimeException('Forced upload failure.');
        }

        $storagePath = 'notes/fake-'.Str::lower(Str::random(40)).'.pdf';
        $this->uploads[] = $storagePath;
        $this->files[$storagePath] = $bytes;

        return [
            'path' => $storagePath,
            'size' => strlen($bytes),
            'sha256' => hash('sha256', $bytes),
        ];
    }

    public function read(string $path): string
    {
        if ($this->failReads || ! isset($this->files[$path])) {
            throw new RuntimeException('The note file could not be read.');
        }

        return $this->files[$path];
    }

    public function stream(string $path)
    {
        if ($this->failReads || ! isset($this->files[$path])) {
            throw new RuntimeException('The note file could not be read.');
        }

        $stream = fopen('php://temp', 'rb+');

        if ($stream === false) {
            throw new RuntimeException('The note file could not be read.');
        }

        fwrite($stream, $this->files[$path]);
        rewind($stream);

        return $stream;
    }

    public function delete(string $path): void
    {
        if ($this->failDeletes) {
            throw new RuntimeException('Forced delete failure.');
        }

        $this->deletions[] = $path;
        unset($this->files[$path]);
    }

    public function put(string $path, string $bytes): void
    {
        $this->files[$path] = $bytes;
    }
}
