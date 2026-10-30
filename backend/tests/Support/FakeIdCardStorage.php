<?php

namespace Tests\Support;

use App\Services\IdCardStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

class FakeIdCardStorage implements IdCardStorage
{
    /**
     * @var array<int, string>
     */
    public array $uploads = [];

    /**
     * @var array<int, string>
     */
    public array $deletions = [];

    public bool $failUploads = false;

    public bool $failDeletes = false;

    public function upload(UploadedFile $file): string
    {
        if ($this->failUploads) {
            throw new RuntimeException('Forced upload failure.');
        }

        $publicId = 'id-cards/fake-'.Str::lower(Str::random(24));
        $this->uploads[] = $publicId;

        return $publicId;
    }

    public function delete(string $publicId): void
    {
        if ($this->failDeletes) {
            throw new RuntimeException('Forced delete failure.');
        }

        $this->deletions[] = $publicId;
    }
}
