<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;

interface NoteStorage
{
    /**
     * @return array{path: string, size: int, sha256: string}
     */
    public function store(UploadedFile $file): array;

    public function read(string $path): string;

    /**
     * @return resource
     */
    public function stream(string $path);

    public function delete(string $path): void;
}
