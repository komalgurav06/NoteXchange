<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;

interface IdCardStorage
{
    public function upload(UploadedFile $file): string;

    /**
     * @return array{bytes: string, mime: string}
     */
    public function fetch(string $publicId, ?string $mime = null): array;

    public function delete(string $publicId): void;
}
