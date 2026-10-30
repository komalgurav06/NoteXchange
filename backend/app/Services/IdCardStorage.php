<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;

interface IdCardStorage
{
    public function upload(UploadedFile $file): string;

    public function delete(string $publicId): void;
}
